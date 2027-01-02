"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  CategoryDto,
  ContentCollectionDto,
  TagDto,
  TitleDetailDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { BulkEditModal } from "./bulk-edit-modal";
import { ExtendedFilterModal } from "./extended-filter-modal";
import { ImageChooserModal, type ImageChooserKind } from "./image-chooser-modal";
import { LiveTvEpgPanel } from "./live-tv-epg-panel";
import {
  MmBulkEditIcon,
  MmCategoriesIcon,
  MmDeleteIcon,
  MmEditIcon,
  MmExportIcon,
  MmFetchIcon,
  MmFilterIcon,
  MmGenresIcon,
  MmGridIcon,
  MmListIcon,
  MmPlusIcon,
  MmScrapeIcon,
  MmTagsIcon,
} from "./media-manager-icons";
import { MediaManagerInspector } from "./media-manager-inspector";
import { MovieSetsPanel } from "./movie-sets-panel";
import { PersonsPanel } from "./persons-panel";
import { PublishingPanel } from "./publishing-panel";
import { SearchScrapeModal } from "./search-scrape-modal";
import { TvHierarchyTree } from "./tv-hierarchy-tree";
import {
  COMPLETENESS_FILTER_OPTIONS,
  DEFAULT_EXTENDED_FILTER,
  applyExtendedFilter,
  computeCompleteness,
  countActiveExtendedFilters,
  exportTitlesToCsv,
  type CompletenessFilter,
  type ExtendedMovieFilter,
  type FilterPreset,
  type MediaManagerTab,
} from "./media-manager-types";

const PRESETS_STORAGE_KEY = "tongdontv:admin:mm-filter-presets:v1";

interface MediaManagerWorkbenchProps {
  initialTab?: MediaManagerTab;
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function MediaManagerWorkbench({
  initialTab = "movies",
}: MediaManagerWorkbenchProps): JSX.Element {
  const router = useRouter();
  const tab = initialTab;
  const [query, setQuery] = useState("");
  const [extendedFilter, setExtendedFilter] = useState<ExtendedMovieFilter>(
    DEFAULT_EXTENDED_FILTER,
  );
  const [presets, setPresets] = useState<FilterPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [titles, setTitles] = useState<TitleDetailDto[]>([]);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [moviesForSets, setMoviesForSets] = useState<TitleSummaryDto[]>([]);
  const [selectedTitleId, setSelectedTitleId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<TitleDetailDto | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);
  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);

  // Modals
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showScrapeModal, setShowScrapeModal] = useState(false);
  const [imageChooserKind, setImageChooserKind] =
    useState<ImageChooserKind | null>(null);

  useEffect(() => {
    setPage(1);
    setInspectorOpen(false);
  }, [tab]);

  // Load saved filter presets
  useEffect(() => {
    try {
      const raw = window.localStorage?.getItem?.(PRESETS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) setPresets(parsed as FilterPreset[]);
      }
    } catch {
      // ignore
    }
  }, []);

  function persistPresets(next: FilterPreset[]) {
    setPresets(next);
    try {
      window.localStorage?.setItem?.(PRESETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    const api = createAdminApiClient();
    try {
      const typeParam =
        tab === "tv"
          ? "series"
          : tab === "videos"
            ? ["trailer", "audio", "short"]
            : "movie";
      const [titlesRes, catRes, tagRes, colRes] = await Promise.all([
        api.adminListTitles({
          type: typeParam,
          page,
          limit: 50,
        }),
        api.adminListCategories(),
        api.adminListTags(),
        api.adminListCollections(),
      ]);
      setTitles(titlesRes.data);
      setTotal(titlesRes.pagination?.total ?? titlesRes.data.length);
      setTotalPages(Math.max(1, titlesRes.pagination?.pages ?? 1));
      setCategories(catRes.data);
      setTags(tagRes.data);
      setCollections(colRes.data);
      if (titlesRes.data.length > 0) {
        setSelectedTitleId((prev) =>
          prev && titlesRes.data.some((t) => t.id === prev)
            ? prev
            : titlesRes.data[0]!.id,
        );
      } else {
        setSelectedTitleId(null);
        setSelectedDetail(null);
      }
    } catch {
      setError("Failed to load Media Manager catalog.");
    } finally {
      setLoading(false);
    }
  }, [tab, page]);

  const loadCollectionsAndMovies = useCallback(async () => {
    const api = createAdminApiClient();
    try {
      const [colRes, movRes] = await Promise.all([
        api.adminListCollections(),
        api.adminListTitles({ type: "movie", limit: 100 }),
      ]);
      setCollections(colRes.data);
      setMoviesForSets(movRes.data);
    } catch {
      setError("Failed to load Movie Sets.");
    }
  }, []);

  useEffect(() => {
    if (tab === "movies" || tab === "tv" || tab === "videos") {
      void loadWorkspace();
    } else if (tab === "sets") {
      void loadCollectionsAndMovies();
    }
  }, [tab, loadWorkspace, loadCollectionsAndMovies]);

  // Fetch full TitleDetailDto when selection changes
  useEffect(() => {
    if (
      !selectedTitleId ||
      (tab !== "movies" && tab !== "tv" && tab !== "videos")
    ) {
      return;
    }
    let active = true;
    createAdminApiClient()
      .adminGetTitle(selectedTitleId)
      .then((res) => {
        if (active) setSelectedDetail(res.data);
      })
      .catch(() => {
        if (active) setSelectedDetail(null);
      });
    return () => {
      active = false;
    };
  }, [selectedTitleId, tab]);

  const filteredTitles = useMemo(
    () => applyExtendedFilter(titles, query, extendedFilter),
    [titles, query, extendedFilter],
  );
  const activeFilterCount = useMemo(
    () => countActiveExtendedFilters(extendedFilter),
    [extendedFilter],
  );
  const checkedTitles = useMemo(
    () => titles.filter((t) => checkedIds.has(t.id)),
    [titles, checkedIds],
  );

  function handleInspectorSaved(updated: TitleDetailDto) {
    setSelectedDetail(updated);
    setTitles((prev) =>
      prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)),
    );
    setStatusMessage(`Saved "${updated.title}".`);
  }

  async function handleBulkDelete() {
    if (checkedIds.size === 0) return;
    setError(null);
    try {
      const ids = Array.from(checkedIds);
      const res = await createAdminApiClient().adminBulkDeleteTitles({ ids });
      const deleted = res.data.filter((r) => r.status === "deleted").length;
      setCheckedIds(new Set());
      setStatusMessage(`Deleted ${deleted} item(s).`);
      await loadWorkspace();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Bulk delete failed.",
      );
    }
  }

  async function handleDeleteOne(item: TitleDetailDto) {
    setError(null);
    try {
      await createAdminApiClient().adminDeleteTitle(item.id);
      setStatusMessage(`Deleted "${item.title}".`);
      if (selectedTitleId === item.id) {
        setSelectedTitleId(null);
        setSelectedDetail(null);
        setInspectorOpen(false);
      }
      await loadWorkspace();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Delete failed.",
      );
    }
  }

  return (
    <div className="mm-shell" data-testid="media-manager-workbench">
      {/* tinyMediaManager v5 Command Bar (navigation lives in Level-3 sub-sidebar) */}
      <div className="mm-command-bar" data-testid="mm-top-toolbar">
        <strong style={{ fontSize: "0.9rem", textTransform: "capitalize" }}>
          {tab === "tv"
            ? "TV Shows"
            : tab === "sets"
              ? "Movie Sets (Collections)"
              : tab === "live"
                ? "Live TV & EPG"
                : tab === "videos"
                  ? "Videos & Shorts"
                  : tab}
        </strong>

        <div className="mm-command-actions">
          <Link
            href="/content/categories"
            className="admin-icon-action"
            aria-label="Categories"
            title="Manage Categories"
            data-hint="Categories"
            data-hint-pos="bottom"
          >
            <MmCategoriesIcon />
          </Link>
          <Link
            href="/content/genres"
            className="admin-icon-action"
            aria-label="Genres"
            title="Manage Genres"
            data-hint="Genres"
            data-hint-pos="bottom"
          >
            <MmGenresIcon />
          </Link>
          <Link
            href="/content/tags"
            className="admin-icon-action"
            aria-label="Tags"
            title="Manage Tags"
            data-hint="Tags"
            data-hint-pos="bottom"
          >
            <MmTagsIcon />
          </Link>
          <span className="mm-bar-divider" aria-hidden="true" />
          <Link
            href="/content/import-prep"
            className="admin-icon-action"
            aria-label="Fetch & Prepare (TMDb)"
            title="Fetch & Prepare (TMDb)"
            data-hint="Fetch & Prepare"
            data-hint-pos="bottom"
          >
            <MmFetchIcon />
          </Link>
          <Link
            href={`/content/new?library=${tab === "tv" ? "tv" : "movies"}`}
            className="admin-icon-action"
            aria-label="New Draft"
            title="New Draft"
            data-hint="New Draft"
            data-hint-pos="bottom"
          >
            <MmPlusIcon />
          </Link>
          <button
            type="button"
            className="admin-icon-action"
            disabled={!selectedDetail}
            aria-label="Search & Scrape"
            title="Search & Scrape metadata"
            data-hint="Search & Scrape"
            data-hint-pos="bottom"
            onClick={() => setShowScrapeModal(true)}
          >
            <MmScrapeIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            disabled={!selectedDetail}
            aria-label="Edit"
            title="Open Edit Media page"
            data-hint="Edit Media"
            data-hint-pos="bottom"
            onClick={() => {
              if (selectedDetail) router.push(`/content/${selectedDetail.id}`);
            }}
          >
            <MmEditIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            disabled={checkedIds.size === 0}
            aria-label={`Bulk Edit (${checkedIds.size})`}
            title={`Bulk Edit (${checkedIds.size})`}
            data-hint={`Bulk Edit (${checkedIds.size})`}
            data-hint-pos="bottom"
            onClick={() => setShowBulkModal(true)}
          >
            <MmBulkEditIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            disabled={checkedIds.size === 0}
            aria-label={`Delete (${checkedIds.size})`}
            title={`Delete (${checkedIds.size})`}
            data-hint={`Delete (${checkedIds.size})`}
            data-hint-pos="bottom"
            onClick={handleBulkDelete}
          >
            <MmDeleteIcon />
          </button>
          <button
            type="button"
            className="admin-icon-action"
            disabled={filteredTitles.length === 0}
            aria-label="Export CSV"
            title="Export CSV"
            data-hint="Export CSV"
            data-hint-pos="bottom"
            onClick={() =>
              triggerDownload(
                `tongdontv-${tab}.csv`,
                exportTitlesToCsv(
                  checkedTitles.length > 0 ? checkedTitles : filteredTitles,
                ),
                "text/csv;charset=utf-8",
              )
            }
          >
            <MmExportIcon />
          </button>
        </div>
      </div>

      {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
      {error ? <Toast tone="danger" message={error} /> : null}

      {tab === "sets" ? (
        <MovieSetsPanel
          collections={collections}
          allMovies={moviesForSets}
          onCollectionsChanged={loadCollectionsAndMovies}
        />
      ) : tab === "live" ? (
        <LiveTvEpgPanel />
      ) : tab === "persons" ? (
        <PersonsPanel categories={categories} tags={tags} />
      ) : tab === "publishing" ? (
        <PublishingPanel />
      ) : (
        <>
          {/* Search + Quick Completeness + Extended Filter bar */}
          <div className="mm-filter-bar">
            <Input
              label="Search"
              aria-label="Filter media manager"
              placeholder="Search by title or slug…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <label className="td-field">
              <span className="td-label">Completeness</span>
              <select
                aria-label="Completeness filter"
                className="admin-select"
                value={extendedFilter.completeness}
                onChange={(e) =>
                  setExtendedFilter((prev) => ({
                    ...prev,
                    completeness: e.target.value as CompletenessFilter,
                  }))
                }
              >
                {COMPLETENESS_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="admin-icon-action"
              aria-label={
                activeFilterCount > 0
                  ? `Extended Filter (${activeFilterCount})`
                  : "Extended Filter"
              }
              title="Extended Filter"
              data-hint={
                activeFilterCount > 0
                  ? `Extended Filter (${activeFilterCount})`
                  : "Extended Filter"
              }
              data-hint-pos="bottom"
              onClick={() => setShowFilterModal(true)}
            >
              <MmFilterIcon />
            </button>
            <button
              type="button"
              className="admin-icon-action"
              data-active={viewMode === "list" ? "true" : "false"}
              aria-label="List view"
              title="List view"
              data-hint="List view"
              data-hint-pos="bottom"
              onClick={() => setViewMode("list")}
            >
              <MmListIcon />
            </button>
            <button
              type="button"
              className="admin-icon-action"
              data-active={viewMode === "grid" ? "true" : "false"}
              aria-label="Grid view"
              title="Grid view"
              data-hint="Grid view"
              data-hint-pos="bottom"
              onClick={() => setViewMode("grid")}
            >
              <MmGridIcon />
            </button>
            <button
              type="button"
              className="admin-icon-action"
              data-active={inspectorOpen ? "true" : "false"}
              aria-label={inspectorOpen ? "Collapse Preview" : "Open Preview"}
              title={inspectorOpen ? "Collapse Preview" : "Open Preview"}
              data-hint={inspectorOpen ? "Collapse Preview" : "Open Preview"}
              data-hint-pos="bottom"
              onClick={() => setInspectorOpen((o) => !o)}
            >
              <MmEditIcon />
            </button>
          </div>

          {/* Master-Detail Split Pane */}
          <div
            className={`mm-split-pane${inspectorOpen ? "" : " mm-split-pane--full"}`}
          >
            <div className="mm-list-pane">
              {loading ? (
                <p className="admin-muted-small" style={{ padding: "16px" }}>
                  Loading media catalog…
                </p>
              ) : filteredTitles.length === 0 ? (
                <p
                  className="admin-muted-small"
                  data-testid="mm-empty-list"
                  style={{ padding: "16px" }}
                >
                  No titles match the current filter.
                </p>
              ) : tab === "tv" && viewMode === "list" ? (
                <div className="mm-table-scroll">
                  <TvHierarchyTree
                    seriesList={filteredTitles}
                    selectedTitleId={selectedTitleId}
                    checkedIds={checkedIds}
                    onToggleCheck={(id, checked) =>
                      setCheckedIds((prev) => {
                        const next = new Set(prev);
                        if (checked) next.add(id);
                        else next.delete(id);
                        return next;
                      })
                    }
                    onSelectNode={(id) => {
                      setSelectedTitleId(id);
                      setInspectorOpen(true);
                    }}
                    onDeleteNode={(item) => void handleDeleteOne(item)}
                  />
                </div>
              ) : viewMode === "grid" ? (
                <div className="mm-table-scroll" style={{ padding: "12px" }}>
                  <div className="mm-person-grid" data-testid="mm-catalog-grid">
                    {filteredTitles.map((item) => {
                      const c = computeCompleteness(item);
                      const isSelected = item.id === selectedTitleId;
                      return (
                        <article
                          key={item.id}
                          className="mm-person-card"
                          data-selected={isSelected ? "true" : "false"}
                          style={{
                            cursor: "pointer",
                            borderColor: isSelected
                              ? "var(--theme-accent, #e11d48)"
                              : undefined,
                          }}
                          onClick={() => {
                            setSelectedTitleId(item.id);
                            setInspectorOpen(true);
                          }}
                        >
                          <div className="mm-person-media">
                            <div
                              className="mm-person-check"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                aria-label={`Select ${item.title}`}
                                checked={checkedIds.has(item.id)}
                                onChange={(e) =>
                                  setCheckedIds((prev) => {
                                    const next = new Set(prev);
                                    if (e.target.checked) next.add(item.id);
                                    else next.delete(item.id);
                                    return next;
                                  })
                                }
                              />
                            </div>
                            {item.metadata?.posterUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={item.metadata.posterUrl} alt={item.title} />
                            ) : (
                              <span aria-hidden="true" className="mm-person-initials">
                                {item.title.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="mm-person-body">
                            <h3 className="mm-person-name">{item.title}</h3>
                            <div className="mm-person-sub">
                              {item.type} · {(item.maturityRating ?? "nr").toUpperCase()} · v{item.version ?? 1} · {item.editorialStatus ?? "draft"}
                            </div>
                            <div className="mm-status-strip">
                              <span className="mm-status-pill" data-ok={c.metadata ? "true" : "false"}>M</span>
                              <span className="mm-status-pill" data-ok={c.artwork ? "true" : "false"}>A</span>
                              <span className="mm-status-pill" data-ok={c.trailer ? "true" : "false"}>T</span>
                              <span className="mm-status-pill" data-ok={c.subtitles ? "true" : "false"}>S</span>
                              <span className="mm-status-pill" data-ok={c.video ? "true" : "false"}>V</span>
                            </div>
                            <div
                              className="mm-person-actions"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Link
                                href={`/content/${item.id}`}
                                className="admin-icon-action"
                                aria-label={`Edit ${item.title}`}
                                title="Edit Media"
                                data-hint="Edit"
                                data-hint-pos="bottom"
                              >
                                <MmEditIcon />
                              </Link>
                              <button
                                type="button"
                                className="admin-icon-action"
                                aria-label={`Delete ${item.title}`}
                                title="Delete"
                                data-hint="Delete"
                                data-hint-pos="bottom"
                                onClick={() => void handleDeleteOne(item)}
                              >
                                <MmDeleteIcon />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <>
                  <div className="mm-table-scroll">
                    <table className="mm-table" data-testid="mm-catalog-table">
                      <thead>
                        <tr>
                          <th style={{ width: 32 }}>
                            <input
                              type="checkbox"
                              aria-label="Select all visible"
                              checked={
                                filteredTitles.length > 0 &&
                                filteredTitles.every((t) => checkedIds.has(t.id))
                              }
                              onChange={(e) =>
                                setCheckedIds(
                                  e.target.checked
                                    ? new Set(filteredTitles.map((t) => t.id))
                                    : new Set(),
                                )
                              }
                            />
                          </th>
                          <th>Title</th>
                          <th>Type</th>
                          <th>Maturity</th>
                          <th>Version</th>
                          <th>Status</th>
                          <th style={{ width: 64 }}>Year</th>
                          <th
                            style={{ width: 136 }}
                            title="Metadata / Artwork / Trailer / Subtitles / Video"
                          >
                            M · A · T · S · V
                          </th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTitles.map((item) => {
                          const c = computeCompleteness(item);
                          const isSelected = item.id === selectedTitleId;
                          return (
                            <tr
                              key={item.id}
                              data-selected={isSelected ? "true" : "false"}
                              onClick={() => {
                                setSelectedTitleId(item.id);
                                setInspectorOpen(true);
                              }}
                            >
                              <td onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${item.title}`}
                                  checked={checkedIds.has(item.id)}
                                  onChange={(e) =>
                                    setCheckedIds((prev) => {
                                      const next = new Set(prev);
                                      if (e.target.checked) next.add(item.id);
                                      else next.delete(item.id);
                                      return next;
                                    })
                                  }
                                />
                              </td>
                              <td>
                                <div className="mm-title-cell">
                                  <strong>{item.title}</strong>
                                  <span className="mm-title-sub">
                                    {(item.genres ?? []).slice(0, 3).join(", ") ||
                                      "No genres"}
                                  </span>
                                </div>
                              </td>
                              <td>{item.type}</td>
                              <td>
                                <BadgeTag tone="neutral">
                                  {(item.maturityRating ?? "nr").toUpperCase()}
                                </BadgeTag>
                              </td>
                              <td>v{item.version ?? 1}</td>
                              <td>
                                <BadgeTag
                                  tone={
                                    item.editorialStatus === "published"
                                      ? "success"
                                      : "info"
                                  }
                                >
                                  {item.editorialStatus ?? "draft"}
                                </BadgeTag>
                              </td>
                              <td>{item.metadata?.year ?? "—"}</td>
                              <td>
                                <div className="mm-status-strip">
                                  <span
                                    className="mm-status-pill"
                                    data-ok={c.metadata ? "true" : "false"}
                                    title="Metadata"
                                  >
                                    M
                                  </span>
                                  <span
                                    className="mm-status-pill"
                                    data-ok={c.artwork ? "true" : "false"}
                                    title="Artwork"
                                  >
                                    A
                                  </span>
                                  <span
                                    className="mm-status-pill"
                                    data-ok={c.trailer ? "true" : "false"}
                                    title="Trailer"
                                  >
                                    T
                                  </span>
                                  <span
                                    className="mm-status-pill"
                                    data-ok={c.subtitles ? "true" : "false"}
                                    title="Subtitles"
                                  >
                                    S
                                  </span>
                                  <span
                                    className="mm-status-pill"
                                    data-ok={c.video ? "true" : "false"}
                                    title="Video"
                                  >
                                    V
                                  </span>
                                </div>
                              </td>
                              <td onClick={(e) => e.stopPropagation()}>
                                <div className="mm-command-actions">
                                  <Link
                                    href={`/content/${item.id}`}
                                    className="admin-icon-action"
                                    aria-label={`Edit ${item.title}`}
                                    title="Edit Media"
                                    data-hint="Edit"
                                    data-hint-pos="bottom"
                                  >
                                    <MmEditIcon />
                                  </Link>
                                  <button
                                    type="button"
                                    className="admin-icon-action"
                                    aria-label={`Delete ${item.title}`}
                                    title="Delete"
                                    data-hint="Delete"
                                    data-hint-pos="bottom"
                                    onClick={() => void handleDeleteOne(item)}
                                  >
                                    <MmDeleteIcon />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="mm-footer-bar" data-testid="mm-footer-stats">
                    <span>
                      Showing {filteredTitles.length} of {total || titles.length} ·{" "}
                      {checkedIds.size} selected
                    </span>
                    {totalPages > 1 ? (
                      <div className="mm-command-actions">
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Prev
                        </Button>
                        <span>
                          {page}/{totalPages}
                        </span>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={page >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Next
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </>
              )}
              {(tab === "tv" && viewMode === "list") || viewMode === "grid" ? (
                <div className="mm-footer-bar" data-testid="mm-footer-stats">
                  <span>
                    Showing {filteredTitles.length} of {total || titles.length} ·{" "}
                    {checkedIds.size} selected
                  </span>
                  {totalPages > 1 ? (
                    <div className="mm-command-actions">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Prev
                      </Button>
                      <span>
                        {page}/{totalPages}
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {inspectorOpen ? (
              <MediaManagerInspector
                title={selectedDetail}
                categories={categories}
                tags={tags}
                collections={collections}
                onOpenImageChooser={(kind) => setImageChooserKind(kind)}
                onClose={() => setInspectorOpen(false)}
              />
            ) : null}
          </div>
        </>
      )}

      {showFilterModal ? (
        <ExtendedFilterModal
          filter={extendedFilter}
          presets={presets}
          categories={categories}
          tags={tags}
          onApply={setExtendedFilter}
          onSavePreset={(name, f) =>
            persistPresets([
              ...presets,
              { id: `${Date.now()}`, name, filter: f },
            ])
          }
          onDeletePreset={(id) =>
            persistPresets(presets.filter((p) => p.id !== id))
          }
          onClose={() => setShowFilterModal(false)}
        />
      ) : null}

      {showBulkModal && checkedTitles.length > 0 ? (
        <BulkEditModal
          selectedTitles={checkedTitles}
          categories={categories}
          tags={tags}
          collections={collections}
          onClose={() => setShowBulkModal(false)}
          onApplied={() => {
            setStatusMessage(`Updated ${checkedTitles.length} item(s).`);
            void loadWorkspace();
          }}
        />
      ) : null}

      {showScrapeModal && selectedDetail ? (
        <SearchScrapeModal
          title={selectedDetail}
          onClose={() => setShowScrapeModal(false)}
          onScraped={handleInspectorSaved}
        />
      ) : null}

      {imageChooserKind && selectedDetail ? (
        <ImageChooserModal
          title={selectedDetail}
          kind={imageChooserKind}
          onClose={() => setImageChooserKind(null)}
          onSaved={handleInspectorSaved}
        />
      ) : null}
    </div>
  );
}
