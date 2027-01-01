"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  CategoryDto,
  ContentCollectionDto,
  TagDto,
  TitleDetailDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";
import { Button, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { BulkEditModal } from "./bulk-edit-modal";
import { EditMovieModal } from "./edit-movie-modal";
import { ExtendedFilterModal } from "./extended-filter-modal";
import { ImageChooserModal, type ImageChooserKind } from "./image-chooser-modal";
import { LiveTvEpgPanel } from "./live-tv-epg-panel";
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
  const [tab, setTab] = useState<MediaManagerTab>(initialTab);
  const [query, setQuery] = useState("");
  const [extendedFilter, setExtendedFilter] = useState<ExtendedMovieFilter>(
    DEFAULT_EXTENDED_FILTER,
  );
  const [presets, setPresets] = useState<FilterPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [titles, setTitles] = useState<TitleSummaryDto[]>([]);
  const [moviesForSets, setMoviesForSets] = useState<TitleSummaryDto[]>([]);
  const [selectedTitleId, setSelectedTitleId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<TitleDetailDto | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);
  const [collections, setCollections] = useState<ContentCollectionDto[]>([]);

  // Modals
  const [showEditModal, setShowEditModal] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showScrapeModal, setShowScrapeModal] = useState(false);
  const [imageChooserKind, setImageChooserKind] =
    useState<ImageChooserKind | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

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
          limit: 100,
        }),
        api.adminListCategories(),
        api.adminListTags(),
        api.adminListCollections(),
      ]);
      setTitles(titlesRes.data);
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
  }, [tab]);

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

  return (
    <div className="mm-shell" data-testid="media-manager-workbench">
      {/* tinyMediaManager v5 Command Bar: Mode Tabs + Actions */}
      <div className="mm-command-bar" data-testid="mm-top-toolbar">
        <nav aria-label="Media Manager sections" className="admin-tabs" role="tablist">
          {(
            [
              ["movies", "Movies"],
              ["tv", "TV Shows"],
              ["sets", "Movie Sets (Collections)"],
              ["live", "Live TV & EPG"],
              ["videos", "Videos & Shorts"],
              ["persons", "Persons"],
              ["publishing", "Publishing"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className="admin-tab"
              data-active={tab === id ? "true" : "false"}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="mm-command-actions">
          <Link href="/content/import-prep">
            <Button type="button" variant="secondary">
              + Fetch &amp; Prepare (TMDb)
            </Button>
          </Link>
          <Link href={`/content/new?library=${tab === "tv" ? "tv" : "movies"}`}>
            <Button type="button" variant="secondary">
              + New Draft
            </Button>
          </Link>
          <Button
            type="button"
            variant="secondary"
            disabled={!selectedDetail}
            onClick={() => setShowScrapeModal(true)}
          >
            Search &amp; Scrape
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!selectedDetail}
            onClick={() => setShowEditModal(true)}
          >
            Edit
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={checkedIds.size === 0}
            onClick={() => setShowBulkModal(true)}
          >
            Bulk Edit ({checkedIds.size})
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={checkedIds.size === 0}
            onClick={handleBulkDelete}
          >
            Delete ({checkedIds.size})
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={filteredTitles.length === 0}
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
            Export CSV
          </Button>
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
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowFilterModal(true)}
            >
              Extended Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </Button>
          </div>

          {/* Master-Detail Split Pane */}
          <div className="mm-split-pane">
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
              ) : tab === "tv" ? (
                <>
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
                      onSelectNode={(id) => setSelectedTitleId(id)}
                    />
                  </div>
                  <div className="mm-footer-bar" data-testid="mm-footer-stats">
                    <span>
                      Showing {filteredTitles.length} of {titles.length}
                    </span>
                    <span>{checkedIds.size} selected</span>
                  </div>
                </>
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
                          <th style={{ width: 64 }}>Year</th>
                          <th style={{ width: 60 }}>Rating</th>
                          <th
                            style={{ width: 136 }}
                            title="Metadata / Artwork / Trailer / Subtitles / Video"
                          >
                            M · A · T · S · V
                          </th>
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
                              onClick={() => setSelectedTitleId(item.id)}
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
                              <td>{item.metadata?.year ?? "—"}</td>
                              <td>
                                {typeof item.metadata?.rating === "number"
                                  ? item.metadata.rating.toFixed(1)
                                  : "—"}
                              </td>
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
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="mm-footer-bar" data-testid="mm-footer-stats">
                    <span>
                      Showing {filteredTitles.length} of {titles.length}
                    </span>
                    <span>{checkedIds.size} selected</span>
                  </div>
                </>
              )}
            </div>

            <MediaManagerInspector
              title={selectedDetail}
              categories={categories}
              tags={tags}
              collections={collections}
              onOpenEditModal={() => setShowEditModal(true)}
              onOpenImageChooser={(kind) => setImageChooserKind(kind)}
            />
          </div>
        </>
      )}

      {showEditModal && selectedDetail ? (
        <EditMovieModal
          title={selectedDetail}
          categories={categories}
          tags={tags}
          collections={collections}
          onClose={() => setShowEditModal(false)}
          onSaved={handleInspectorSaved}
        />
      ) : null}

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
