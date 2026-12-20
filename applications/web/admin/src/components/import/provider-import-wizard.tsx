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

type SearchTab = "title" | "id" | "movies-tv" | "bulk";

const SEARCH_TABS_TMDB: readonly { id: SearchTab; label: string }[] = [
  { id: "title", label: "Title" },
  { id: "id", label: "ID" },
  { id: "movies-tv", label: "Movie / TV Show" },
  { id: "bulk", label: "Bulk Import by ID" },
];

const SEARCH_TABS_OMDB: readonly { id: SearchTab; label: string }[] = [
  { id: "title", label: "Title" },
  { id: "id", label: "ID" },
  { id: "movies-tv", label: "Movie / TV Show" },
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
}

/** Provider media type a library maps to, or null when the provider has no
 *  equivalent (live_tv, videos, shorts). */
function libraryProviderMediaType(library: MediaLibraryConfig): MetadataImportMediaType | null {
  if (library.types.includes("movie")) return "movie";
  if (library.types.includes("series")) return "series";
  return null;
}

export function ProviderImportWizard({ source, library, onImported }: ProviderImportWizardProps): JSX.Element {
  const isTmdb = source === "tmdb";
  const providerName = isTmdb ? "TMDb" : "OMDb";
  const scopedMediaType = library ? libraryProviderMediaType(library) : undefined;
  const supported = scopedMediaType !== undefined && scopedMediaType !== null;
  // Legacy standalone pages pass no library: unchanged (all tabs available).
  const tabs = (isTmdb ? SEARCH_TABS_TMDB : SEARCH_TABS_OMDB).filter((t) =>
    library && library.id !== "movies" && library.id !== "tv" ? t.id !== "movies-tv" : true,
  );

  const [tab, setTab] = useState<SearchTab>("title");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdDrafts, setCreatedDrafts] = useState<
    Array<{ id: string; title: string; slug: string }> | null
  >(null);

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

  // Movie/TV tab radio choice (scoped libraries default to their own type)
  const [moviesTvChoice, setMoviesTvChoice] = useState<MetadataImportMediaType>(
    scopedMediaType ?? "movie",
  );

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
    if (next !== "title" && next !== "movies-tv") {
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
    setCreatedDrafts(null);
    if (!query.trim()) {
      setErrorMessage("Enter a title to search the provider.");
      return;
    }
    setSearching(true);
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
    } catch (err) {
      setResults([]);
      setSelected(new Set());
      setSearched(false);
      setErrorMessage(err instanceof ApiClientError ? err.message : "Provider search failed.");
    } finally {
      setSearching(false);
    }
  }

  async function importOne(result: MetadataImportSearchResultDto) {
    setErrorMessage(null);
    setStatusMessage(null);
    setImportingId(result.externalId);
    try {
      const res = await createAdminApiClient().adminImportMetadataTitle({
        source,
        externalId: result.externalId,
        mediaType: result.mediaType,
      });
      setStatusMessage(`Created draft title ${res.data.title} (${res.data.slug}). View drafts below.`);
      setCreatedDrafts([{ id: res.data.id, title: res.data.title, slug: res.data.slug }]);
      setConfirmResult(null);
      void onImported?.();
    } catch (err) {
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
      setCreatedDrafts(
        created.map((r) => ({ id: r.titleId ?? "", title: r.title ?? r.slug ?? r.externalId, slug: r.slug ?? "" })),
      );
      // Everything attempted clears from the selection; failed ids stay
      // visible in status text above with their error detail count.
      setSelected(new Set());
      if (created.length > 0) void onImported?.();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Bulk import failed.");
    } finally {
      setImportingSelection(false);
    }
  }

  async function handleProviderIdImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setCreatedDrafts(null);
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
    try {
      const res = await createAdminApiClient().adminImportMetadataTitle({
        source,
        externalId: trimmed,
        ...(isTmdb ? { mediaType: scopedMediaType ?? providerIdMediaType } : {}),
      });
      setStatusMessage(`Created draft title ${res.data.title} (${res.data.slug}). View drafts below.`);
      setCreatedDrafts([{ id: res.data.id, title: res.data.title, slug: res.data.slug }]);
      void onImported?.();
    } catch (err) {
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
    try {
      const res = await createAdminApiClient().adminBulkImportMetadataTitles({
        source,
        items: scopedItems,
      });
      setBulkResults(res.data);
      const created = res.data.filter((r) => r.status === "created").length;
      setStatusMessage(
        `Bulk ${providerName.toUpperCase()} import complete: ${created} created, ${res.data.length - created} failed.` +
          (created > 0 ? " View drafts below." : ""),
      );
      if (created > 0) void onImported?.();
    } catch (err) {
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
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {createdDrafts && createdDrafts.length > 0 ? (
          <div data-testid="created-draft-links">
            <p className="admin-row-actions">
              <Button
                variant="primary"
                onClick={async () => {
                  await onImported?.();
                  const heading = document.getElementById("content-library-heading");
                  if (heading) {
                    heading.scrollIntoView({ block: "start" });
                  } else if (library) {
                    // Standalone import page: no embedded list to scroll to —
                    // navigate back to the library list where the drafts landed.
                    window.location.href = library.route;
                  }
                }}
              >
                View drafts
              </Button>
              <span className="admin-muted-small">— or open a draft directly:</span>
            </p>
            <ul>
              {createdDrafts
                .filter((d) => d.id)
                .map((draft) => (
                  <li key={draft.id}>
                    Draft created: <Link href={`/content/${draft.id}`}>Open {draft.title}</Link>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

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

        {tab === "movies-tv" ? (
          <section
            id={`${source}-panel-movies-tv`}
            role="tabpanel"
            aria-labelledby={`${source}-tab-movies-tv`}
            className="admin-stack-md"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(moviesTvChoice);
              }}
              className="admin-form-grid-2"
            >
              <Input
                label={`Search ${providerName} by title`}
                name={`${source}MoviesTvQuery`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="The Matrix"
              />
              <fieldset className="admin-stack-sm">
                <legend className="td-label">Media type</legend>
                <label>
                  <input
                    type="radio"
                    name={`${source}MediaTypeChoice`}
                    value="movie"
                    checked={moviesTvChoice === "movie"}
                    onChange={() => setMoviesTvChoice("movie")}
                  />{" "}
                  Movie
                </label>{" "}
                <label>
                  <input
                    type="radio"
                    name={`${source}MediaTypeChoice`}
                    value="series"
                    checked={moviesTvChoice === "series"}
                    onChange={() => setMoviesTvChoice("series")}
                  />{" "}
                  TV Show
                </label>
              </fieldset>
              <Button type="submit" loading={searching} hint={`Search ${providerName}`}>
                Search {providerName}
              </Button>
            </form>
            {renderResults()}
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

