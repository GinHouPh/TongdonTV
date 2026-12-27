"use client";

import Link from "next/link";
import { useMemo, useState, type ChangeEvent, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  MetadataBulkImportResultDto,
  MetadataImportMediaType,
  MetadataImportSearchResultDto,
  MetadataImportSource,
} from "@tongdontv/react-shared-models";
import { Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { mediaLibraryForType, type MediaLibraryConfig } from "@/lib/content-helpers";
import { parseBulkIds, parseBulkIdsCsv } from "./bulk-ids";
import {
  IMPORT_VIEW_MODES,
  ImportResults,
  resultKey,
  type ImportResultsViewMode,
} from "./import-results";
import {
  ImportedItemsPanel,
  ImportProgressBanner,
  type ImportedDraftRecord,
  type ImportProgressState,
} from "./import-progress";

type SearchTab = "title" | "id" | "bulk";

const SEARCH_TABS_TMDB: readonly { id: SearchTab; label: string }[] = [
  { id: "title", label: "Title" },
  { id: "id", label: "ID" },
  { id: "bulk", label: "Bulk Import by ID" },
];

const SEARCH_TABS_OMDB: readonly { id: SearchTab; label: string }[] = [
  { id: "title", label: "Title" },
  { id: "id", label: "ID" },
  { id: "bulk", label: "Bulk Import by IMDb ID" },
];

interface ProviderImportWizardProps {
  source: MetadataImportSource;
  /** CR-032 follow-up: wizard lives inside one library page and is scoped to
   *  that library's types. Movies/TV libraries can import from the provider;
   *  other libraries (live_tv/short/trailer/audio) have no provider equivalent,
   *  so the wizard shows a CSV/Create notice instead of searching. */
  library?: MediaLibraryConfig;
  /** Called after at least one draft is created so the hosting library page
   *  can refresh its table. */
  onImported?: () => void | Promise<void>;
  /** Optional shared session list from ImportWizardPage so imported items stay
   *  visible when switching between TMDb, OMDb, and CSV tabs. */
  sessionImported?: ImportedDraftRecord[];
  onItemsImported?: (items: ImportedDraftRecord[]) => void;
  onClearImported?: () => void;
}

/** Provider media type a library maps to, or null when the provider has no
 *  equivalent (live_tv, videos, shorts). */
function libraryProviderMediaType(library: MediaLibraryConfig): MetadataImportMediaType | null {
  if (library.types.includes("movie")) return "movie";
  if (library.types.includes("series")) return "series";
  return null;
}

export function ProviderImportWizard({
  source,
  library,
  onImported,
  sessionImported,
  onItemsImported,
  onClearImported,
}: ProviderImportWizardProps): JSX.Element {
  const isTmdb = source === "tmdb";
  const providerName = isTmdb ? "TMDb" : "OMDb";
  const scopedMediaType = library ? libraryProviderMediaType(library) : undefined;
  const supported = scopedMediaType !== undefined && scopedMediaType !== null;
  // Movies and TV Shows have separate import pages (library scope pins the
  // provider media type), so there is no mixed Movie/TV tab: the Title tab
  // searches within the current library's type.
  const tabs = isTmdb ? SEARCH_TABS_TMDB : SEARCH_TABS_OMDB;

  const [tab, setTab] = useState<SearchTab>("title");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [progress, setProgress] = useState<ImportProgressState | null>(null);
  const [localImported, setLocalImported] = useState<ImportedDraftRecord[]>([]);

  const importedItems = sessionImported ?? localImported;

  function recordImported(items: ImportedDraftRecord[]) {
    const valid = items.filter((item) => item.id);
    if (valid.length === 0) return;
    if (onItemsImported) {
      onItemsImported(valid);
    } else {
      setLocalImported((prev) => {
        const seen = new Set(prev.map((p) => `${p.source}:${p.id}`));
        const additions = valid.filter((v) => !seen.has(`${v.source}:${v.id}`));
        return [...additions, ...prev];
      });
    }
  }

  const importedByKey = useMemo(() => {
    const map = new Map<string, ImportedDraftRecord>();
    for (const item of importedItems) {
      if (item.externalId) {
        map.set(`${item.source}:${item.externalId}`, item);
      }
    }
    return map;
  }, [importedItems]);

  // Title + Movie/TV search state (this page's source only — pages are split,
  // so no cross-source leakage is possible anymore).
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MetadataImportSearchResultDto[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [viewMode, setViewMode] = useState<ImportResultsViewMode>("table");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importingSelection, setImportingSelection] = useState(false);
  const [confirmResult, setConfirmResult] = useState<MetadataImportSearchResultDto | null>(null);
  const [includeSeasonsAndEpisodes, setIncludeSeasonsAndEpisodes] = useState(true);

  // ID tab
  const [providerId, setProviderId] = useState("");
  const [providerIdMediaType, setProviderIdMediaType] = useState<MetadataImportMediaType>(
    scopedMediaType ?? "movie",
  );
  const [importingIdTab, setImportingIdTab] = useState(false);

  // Bulk tab
  const [bulkIdsText, setBulkIdsText] = useState("");
  const [bulkResults, setBulkResults] = useState<MetadataBulkImportResultDto[] | null>(null);
  const [importingBulk, setImportingBulk] = useState(false);

  const selectedResults = useMemo(
    () => results.filter((r) => selected.has(resultKey(r))),
    [results, selected],
  );

  // Library scope: a Movies library only accepts provider "movie" results;
  // a TV library only accepts "series". Everything else is filtered out of
  // the display list (search itself is also pinned server-side below).
  const scopedResults = useMemo(
    () =>
      scopedMediaType
        ? results.filter((r) => r.mediaType === scopedMediaType)
        : results,
    [results, scopedMediaType],
  );
  const scopedOutCount = results.length - scopedResults.length;

  function switchTab(next: SearchTab) {
    setTab(next);
    setConfirmResult(null);
    setErrorMessage(null);
    // Per-tab state must not leak: clear the other tabs' inputs/results so a
    // stale query or bulk list can't be submitted against the wrong tab.
    if (next !== "title") {
      setQuery("");
      setResults([]);
      setSearched(false);
      setSelected(new Set());
    }
    if (next !== "id") {
      setProviderId("");
    }
    if (next !== "bulk") {
      setBulkIdsText("");
      setBulkResults(null);
    }
  }

  function toggleResult(result: MetadataImportSearchResultDto, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(resultKey(result));
      else next.delete(resultKey(result));
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(scopedResults.map(resultKey)) : new Set());
  }

  async function runSearch(mediaType?: MetadataImportMediaType) {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!query.trim()) {
      setErrorMessage("Enter a title to search the provider.");
      return;
    }
    setSearching(true);
    setProgress({
      active: true,
      label: `Searching ${providerName} for "${query.trim()}"…`,
      detail: scopedMediaType
        ? `Filtering results to ${scopedMediaType === "series" ? "TV Shows" : "Movies"}…`
        : "Fetching matching titles…",
    });
    try {
      const res = await createAdminApiClient().adminSearchMetadataImport({
        source,
        query: query.trim(),
        // Library scope pins the upstream search to this library's type.
        ...(mediaType ?? scopedMediaType ? { mediaType: (mediaType ?? scopedMediaType)! } : {}),
      });
      setResults(res.data);
      setSelected(new Set());
      setSearched(true);
      setProgress(null);
    } catch (err) {
      setResults([]);
      setSelected(new Set());
      setSearched(false);
      setProgress(null);
      setErrorMessage(err instanceof ApiClientError ? err.message : "Provider search failed.");
    } finally {
      setSearching(false);
    }
  }

  async function importOne(result: MetadataImportSearchResultDto) {
    setErrorMessage(null);
    setStatusMessage(null);
    setImportingId(result.externalId);
    setProgress({
      active: true,
      label: `Importing "${result.title}" from ${providerName}…`,
      detail:
        result.mediaType === "series" && includeSeasonsAndEpisodes
          ? "Fetching metadata and creating draft title, seasons, and episodes…"
          : "Fetching metadata and creating draft title…",
      total: 1,
    });
    try {
      const res = await createAdminApiClient().adminImportMetadataTitle({
        source,
        externalId: result.externalId,
        mediaType: result.mediaType,
        ...(result.mediaType === "series" ? { includeSeasonsAndEpisodes } : {}),
      });
      const extra =
        res.data.importedFrom?.importedSeasons !== undefined
          ? `${res.data.importedFrom.importedSeasons} seasons, ${res.data.importedFrom.importedEpisodes ?? 0} episodes`
          : undefined;
      setStatusMessage(
        `Created draft title ${res.data.title} (${res.data.slug})${extra ? ` (${extra})` : ""}. View drafts below.`,
      );
      setProgress({
        active: false,
        label: `Imported "${res.data.title}" as draft`,
        detail: extra ? `Included ${extra}` : `Saved to ${library?.label ?? "catalog"} drafts`,
        total: 1,
        completed: 1,
        failed: 0,
      });
      recordImported([
        {
          id: res.data.id,
          title: res.data.title,
          slug: res.data.slug,
          source,
          externalId: result.externalId,
          extra,
        },
      ]);
      setConfirmResult(null);
      void onImported?.();
    } catch (err) {
      setProgress({
        active: false,
        label: `Failed to import "${result.title}"`,
        total: 1,
        completed: 0,
        failed: 1,
      });
      setErrorMessage(err instanceof ApiClientError ? err.message : "Metadata import failed.");
    } finally {
      setImportingId(null);
    }
  }

  async function importSelected() {
    if (selectedResults.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setImportingSelection(true);
    setProgress({
      active: true,
      label: `Importing ${selectedResults.length} selected title(s) from ${providerName}…`,
      detail: `Creating draft titles in ${library?.label ?? "catalog"}…`,
      total: selectedResults.length,
    });
    try {
      const res = await createAdminApiClient().adminBulkImportMetadataTitles({
        source,
        items: selectedResults.map((r) => ({
          externalId: r.externalId,
          mediaType: r.mediaType,
        })),
      });
      const created = res.data.filter((r) => r.status === "created");
      const failed = res.data.length - created.length;
      setStatusMessage(
        `Imported ${created.length} of ${selectedResults.length} selected title(s)` +
          (failed > 0 ? ` — ${failed} failed.` : "."),
      );
      setProgress({
        active: false,
        label: `Imported ${created.length} of ${selectedResults.length} selected title(s)`,
        total: selectedResults.length,
        completed: created.length,
        failed,
      });
      recordImported(
        created.map((r) => ({
          id: r.titleId ?? "",
          title: r.title ?? r.slug ?? r.externalId,
          slug: r.slug ?? "",
          source,
          externalId: r.externalId,
        })),
      );
      // Everything attempted clears from the selection; failed ids stay
      // visible in status text above with their error detail count.
      setSelected(new Set());
      if (created.length > 0) void onImported?.();
    } catch (err) {
      setProgress({
        active: false,
        label: `Selected import failed`,
        total: selectedResults.length,
        completed: 0,
        failed: selectedResults.length,
      });
      setErrorMessage(err instanceof ApiClientError ? err.message : "Bulk import failed.");
    } finally {
      setImportingSelection(false);
    }
  }

  async function handleProviderIdImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    const trimmed = providerId.trim();
    if (isTmdb) {
      if (!/^\d+$/.test(trimmed)) {
        setErrorMessage("Enter a numeric TMDb id such as 603.");
        return;
      }
    } else if (!/^tt\d{7,8}$/.test(trimmed)) {
      setErrorMessage("Enter a valid IMDb id such as tt0133093.");
      return;
    }
    setImportingIdTab(true);
    setProgress({
      active: true,
      label: `Importing ${providerName} ID ${trimmed}…`,
      detail: "Fetching metadata and creating draft title…",
      total: 1,
    });
    try {
      const effectiveMediaType = isTmdb ? (scopedMediaType ?? providerIdMediaType) : undefined;
      const res = await createAdminApiClient().adminImportMetadataTitle({
        source,
        externalId: trimmed,
        ...(effectiveMediaType ? { mediaType: effectiveMediaType } : {}),
        ...(effectiveMediaType === "series" || scopedMediaType === "series"
          ? { includeSeasonsAndEpisodes }
          : {}),
      });
      const extra =
        res.data.importedFrom?.importedSeasons !== undefined
          ? `${res.data.importedFrom.importedSeasons} seasons, ${res.data.importedFrom.importedEpisodes ?? 0} episodes`
          : undefined;
      setStatusMessage(
        `Created draft title ${res.data.title} (${res.data.slug})${extra ? ` (${extra})` : ""}. View drafts below.`,
      );
      setProgress({
        active: false,
        label: `Imported "${res.data.title}" as draft`,
        detail: extra ? `Included ${extra}` : `Saved to ${library?.label ?? "catalog"} drafts`,
        total: 1,
        completed: 1,
        failed: 0,
      });
      recordImported([
        {
          id: res.data.id,
          title: res.data.title,
          slug: res.data.slug,
          source,
          externalId: trimmed,
          extra,
        },
      ]);
      void onImported?.();
    } catch (err) {
      setProgress({
        active: false,
        label: `Failed to import ${providerName} ID ${trimmed}`,
        total: 1,
        completed: 0,
        failed: 1,
      });
      setErrorMessage(err instanceof ApiClientError ? err.message : `${providerName} import failed.`);
    } finally {
      setImportingIdTab(false);
    }
  }

  function handleBulkFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      setBulkIdsText(parseBulkIdsCsv(source, text));
      setBulkResults(null);
    });
  }

  async function handleBulkImport() {
    setErrorMessage(null);
    setStatusMessage(null);
    const { items, errors } = parseBulkIds(source, bulkIdsText);
    if (errors.length > 0) {
      setErrorMessage(errors.join(" "));
      return;
    }
    if (items.length === 0) {
      setErrorMessage(
        isTmdb
          ? "Paste at least one numeric TMDb id (one per line)."
          : "Paste at least one IMDb id such as tt0133093 (one per line).",
      );
      return;
    }
    // Library scope: pin every bare TMDb id to this library's media type so
    // bulk imports land in the current library (explicit movie:/tv: hints
    // that conflict with the scope are dropped with an error above).
    const scopedItems = scopedMediaType
      ? items.map((item) => ({ ...item, mediaType: scopedMediaType }))
      : items;
    setImportingBulk(true);
    setProgress({
      active: true,
      label: `Bulk importing ${scopedItems.length} ${providerName} ID(s)…`,
      detail: `Processing batch in ${library?.label ?? "catalog"}…`,
      total: scopedItems.length,
    });
    try {
      const res = await createAdminApiClient().adminBulkImportMetadataTitles({
        source,
        items: scopedItems,
      });
      setBulkResults(res.data);
      const createdRows = res.data.filter((r) => r.status === "created");
      const created = createdRows.length;
      const failed = res.data.length - created;
      setStatusMessage(
        `Bulk ${providerName.toUpperCase()} import complete: ${created} created, ${failed} failed.` +
          (created > 0 ? " View drafts below." : ""),
      );
      setProgress({
        active: false,
        label: `Bulk ${providerName} import complete: ${created} of ${res.data.length} created`,
        total: res.data.length,
        completed: created,
        failed,
      });
      recordImported(
        createdRows.map((r) => ({
          id: r.titleId ?? "",
          title: r.title ?? r.slug ?? r.externalId,
          slug: r.slug ?? "",
          source,
          externalId: r.externalId,
        })),
      );
      if (created > 0) void onImported?.();
    } catch (err) {
      setProgress({
        active: false,
        label: `Bulk ${providerName} import failed`,
        total: scopedItems.length,
        completed: 0,
        failed: scopedItems.length,
      });
      setErrorMessage(err instanceof ApiClientError ? err.message : "Bulk import failed.");
    } finally {
      setImportingBulk(false);
    }
  }

  function renderResults() {
    if (searched && scopedResults.length === 0) {
      return (
        <p>
          No {providerName} matches found in the {library?.label ?? "selected"} library. Try a
          different title.
        </p>
      );
    }
    if (scopedResults.length === 0) return null;
    return (
      <div className="admin-stack-md">
        <div className="admin-row-actions" role="group" aria-label="Results view mode">
          <span className="admin-muted-small">View:</span>
          {IMPORT_VIEW_MODES.map((mode) => (
            <Button
              key={mode.id}
              variant={viewMode === mode.id ? "primary" : "secondary"}
              onClick={() => setViewMode(mode.id)}
              aria-pressed={viewMode === mode.id}
            >
              {mode.label}
            </Button>
          ))}
        </div>
        {scopedOutCount > 0 ? (
          <p className="admin-muted-small">
            {scopedOutCount} result(s) outside the {library?.label} library were hidden.
          </p>
        ) : null}
        <ImportResults
          results={scopedResults}
          viewMode={viewMode}
          selected={selected}
          importedByKey={importedByKey}
          onToggle={toggleResult}
          onToggleAll={toggleAll}
          importingId={importingId}
          importingSelection={importingSelection}
          onImportOne={(result) => setConfirmResult(result)}
          onImportSelected={() => void importSelected()}
        />
      </div>
    );
  }

  // Library has no provider equivalent (Live TV / Videos / Shorts): keep the
  // section present in the layout but guide editors to Create/CSV instead of
  // running a search that can only import movies/series into the wrong library.
  if (library && !supported) {
    return (
      <div data-testid={`${source}-import-wizard`}>
        <Card title={`${providerName} Import`}>
          <p>
            {providerName} has no {library.label.toLowerCase()} catalog to import from. Use{" "}
            <strong>Create</strong> below to add a {library.label.toLowerCase()} title by hand,
            or use the <strong>CSV</strong> import tab to bulk-add {library.label.toLowerCase()}{" "}
            titles (rows with type <code>{library.types.join("/")}</code>).
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div data-testid={`${source}-import-wizard`}>
      <Card title={`${providerName} Import`}>
        <ImportProgressBanner progress={progress} />
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        <ImportedItemsPanel
          items={importedItems}
          library={library}
          onViewDrafts={onImported}
          onClear={() => {
            if (onClearImported) onClearImported();
            else setLocalImported([]);
          }}
        />
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        {scopedMediaType === "series" ? (
          <label className="admin-checkbox-label" data-testid="import-seasons-episodes-toggle">
            <input
              type="checkbox"
              checked={includeSeasonsAndEpisodes}
              onChange={(e) => setIncludeSeasonsAndEpisodes(e.target.checked)}
            />
            <span>Import all seasons &amp; episodes (creates linked season &amp; episode drafts)</span>
          </label>
        ) : null}

        <nav aria-label={`${providerName} search options`} className="admin-tabs" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${source}-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`${source}-panel-${t.id}`}
              className="admin-tab"
              data-active={tab === t.id ? "true" : "false"}
              onClick={() => switchTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {tab === "title" ? (
          <section id={`${source}-panel-title`} role="tabpanel" aria-labelledby={`${source}-tab-title`}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch();
              }}
              className="admin-form-grid-2"
            >
              <Input
                label={`Search ${providerName} by title`}
                name={`${source}ImportQuery`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="The Matrix"
              />
              <Button type="submit" loading={searching} hint={`Search ${providerName}`}>
                Search {providerName}
              </Button>
            </form>
            {renderResults()}
          </section>
        ) : null}

        {tab === "id" ? (
          <section id={`${source}-panel-id`} role="tabpanel" aria-labelledby={`${source}-tab-id`}>
            <form onSubmit={(e) => void handleProviderIdImport(e)} className="admin-form-grid-2">
              <Input
                label={isTmdb ? "TMDb ID" : "IMDb ID"}
                name={isTmdb ? "tmdbId" : "imdbId"}
                value={providerId}
                onChange={(e) => setProviderId(e.target.value)}
                placeholder={isTmdb ? "603" : "tt0133093"}
              />
              {isTmdb && scopedMediaType ? (
                <p className="admin-muted-small">
                  Media type is locked to this library:{" "}
                  {scopedMediaType === "movie" ? "Movie" : "TV Show"}.
                </p>
              ) : isTmdb ? (
                <label htmlFor="tmdb-id-media-type" className="td-field">
                  <span className="td-label">Media type</span>
                  <select
                    id="tmdb-id-media-type"
                    className="td-input"
                    value={providerIdMediaType}
                    onChange={(e) =>
                      setProviderIdMediaType(e.target.value === "series" ? "series" : "movie")
                    }
                  >
                    <option value="movie">Movie</option>
                    <option value="series">TV Show</option>
                  </select>
                </label>
              ) : null}
              <Button
                type="submit"
                loading={importingIdTab}
                hint={isTmdb ? "Import by TMDb ID" : "Import by IMDb ID"}
              >
                {isTmdb ? "Import by TMDb ID" : "Import by IMDb ID"}
              </Button>
            </form>
            <p className="admin-muted-small">
              {isTmdb
                ? "Numeric TMDb id only. Pick Movie or TV Show so the right detail endpoint is used."
                : "IMDb id (tt…) only. The media type is detected from the OMDb record."}
            </p>
          </section>
        ) : null}

        {tab === "bulk" ? (
          <section id={`${source}-panel-bulk`} role="tabpanel" aria-labelledby={`${source}-tab-bulk`}>
            <div className="admin-stack-md" data-testid={`${source}-bulk-import`}>
              <p>
                {isTmdb
                  ? scopedMediaType
                    ? `One numeric TMDb id per line (or comma-separated). Imports are pinned to this library's media type (${scopedMediaType === "movie" ? "Movie" : "TV Show"}). `
                    : "One numeric TMDb id per line (or comma-separated). Prefix tv: for series "
                  : "One IMDb id (tt…) per line (or comma-separated). "}
                Up to 100 ids per run; each becomes a draft with per-id results.
              </p>
              <label htmlFor={`${source}-bulk-ids`} className="td-field">
                <span className="td-label">{isTmdb ? "TMDb IDs" : "IMDb IDs"}</span>
                <textarea
                  id={`${source}-bulk-ids`}
                  name={`${source}BulkIds`}
                  rows={5}
                  className="td-input"
                  value={bulkIdsText}
                  onChange={(e) => setBulkIdsText(e.target.value)}
                  placeholder={isTmdb ? "603\nmovie:155\ntv:1399" : "tt0133093\ntt0076759"}
                />
              </label>
              <label htmlFor={`${source}-bulk-file`} className="td-field">
                <span className="td-label">Or upload a CSV of IDs</span>
                <input
                  id={`${source}-bulk-file`}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleBulkFile}
                />
              </label>
              <Button variant="primary" loading={importingBulk} onClick={() => void handleBulkImport()}>
                Import {isTmdb ? "TMDb" : "IMDb"} IDs
              </Button>
              {bulkResults ? (
                <ul data-testid={`${source}-bulk-results`}>
                  {bulkResults.map((r) => (
                    <li key={`${r.externalId}-${r.mediaType ?? ""}`}>
                      {r.externalId}: {r.status}
                      {r.titleId ? (
                        <>
                          {" "}— <Link href={`/content/${r.titleId}`}>Open draft</Link>
                        </>
                      ) : null}
                      {r.error ? ` — ${r.error}` : ""}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </section>
        ) : null}
      </Card>

      {confirmResult ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-confirm-title"
          data-testid="import-confirm-dialog"
          className="td-card"
          onKeyDown={(e) => {
            if (e.key === "Escape") setConfirmResult(null);
          }}
        >
          <h2 id="import-confirm-title">Import {confirmResult.title} as draft?</h2>
          <p>
            Creates a new draft title in the{" "}
            {mediaLibraryForType(confirmResult.mediaType).label} library. Provider keys stay
            server-side.
          </p>
          <div className="admin-row-actions">
            <Button variant="secondary" onClick={() => setConfirmResult(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={importingId === confirmResult.externalId}
              onClick={() => void importOne(confirmResult)}
            >
              Confirm Import {confirmResult.title}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

