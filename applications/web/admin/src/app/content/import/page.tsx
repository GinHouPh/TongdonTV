"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  MetadataImportSearchResultDto,
  MetadataImportSource,
} from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Card, Input, Toast } from "@tongdontv/react-design-system";
import { AdminShell } from "@/components/admin-shell";
import { createAdminApiClient } from "@/lib/api";
import { TITLE_TYPES, mediaLibraryForType } from "@/lib/content-helpers";

type WizardId = "tmdb" | "omdb" | "csv";

const WIZARDS: readonly { id: WizardId; label: string; blurb: string }[] = [
  {
    id: "tmdb",
    label: "TMDb Import",
    blurb: "Search TMDb by title, review matches, and import the chosen result as a draft.",
  },
  {
    id: "omdb",
    label: "OMDb Import",
    blurb: "Search OMDb by title or import directly with an IMDb id (tt…).",
  },
  {
    id: "csv",
    label: "CSV Import",
    blurb: "Paste or upload CSV rows, preview them, then create drafts with per-row results.",
  },
];

interface CsvRow {
  slug: string;
  type: string;
  title: string;
  maturityRating: string;
  synopsis?: string | undefined;
  genres?: string[] | undefined;
}

/** Parse the whole CSV text into records, respecting quoted cells that may
 *  span multiple lines and contain commas/newlines (deep-scan fix). */
function parseCsvRecords(raw: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let current = "";
  let inQuotes = false;
  let fieldStarted = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' && current.trim() === "") {
      inQuotes = true;
      current = "";
      fieldStarted = true;
    } else if (ch === ",") {
      record.push(current.trim());
      current = "";
      fieldStarted = false;
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && raw[i + 1] === "\n") i += 1;
      record.push(current.trim());
      current = "";
      fieldStarted = false;
      records.push(record);
      record = [];
    } else {
      current += ch;
      fieldStarted = true;
    }
  }
  if (fieldStarted || current !== "" || record.length > 0) {
    record.push(current.trim());
    records.push(record);
  }
  return records.filter((r) => r.some((cell) => cell !== ""));
}

function parseCsvText(raw: string): { rows: CsvRow[]; errors: string[] } {
  const records = parseCsvRecords(raw);
  if (records.length === 0) return { rows: [], errors: ["CSV is empty."] };
  const header = records[0]!.map((h) => h.toLowerCase().trim());
  const slugIdx = header.indexOf("slug");
  const typeIdx = header.indexOf("type");
  const titleIdx = header.indexOf("title");
  const maturityIdx = header.indexOf("maturityrating");
  if (slugIdx < 0 || titleIdx < 0) {
    return { rows: [], errors: ["CSV header must include slug and title columns."] };
  }
  const dataRecords = records.slice(1);
  const errors: string[] = [];
  // Mirror the server cap (CsvImportTitlesSchema: max 500 rows) so users see
  // the limit in preview instead of a failed submit.
  if (dataRecords.length > 500) {
    errors.push(`CSV has ${dataRecords.length} rows; the maximum is 500 per import.`);
    return { rows: [], errors };
  }
  const rows: CsvRow[] = [];
  dataRecords.forEach((cells, index) => {
    const rowNumber = index + 2;
    const slug = cells[slugIdx] ?? "";
    const title = cells[titleIdx] ?? "";
    const type = (typeIdx >= 0 ? cells[typeIdx] : "") || "movie";
    const maturityRating = ((maturityIdx >= 0 ? cells[maturityIdx] : "") || "pg13").trim();
    if (!slug || !title) {
      errors.push(`Row ${rowNumber}: slug and title are required.`);
      return;
    }
    // Mirror TitleWriteSchema limits so preview matches server validation.
    if (slug.length > 160) {
      errors.push(`Row ${rowNumber}: slug exceeds 160 characters.`);
      return;
    }
    if (title.length > 255) {
      errors.push(`Row ${rowNumber}: title exceeds 255 characters.`);
      return;
    }
    if (maturityRating.length > 16) {
      errors.push(`Row ${rowNumber}: maturityRating exceeds 16 characters.`);
      return;
    }
    if (!(TITLE_TYPES as readonly string[]).includes(type)) {
      errors.push(`Row ${rowNumber}: unknown type "${type}".`);
      return;
    }
    rows.push({
      slug,
      type,
      title,
      maturityRating,
      synopsis: cells[header.indexOf("synopsis")] || undefined,
      // Genres inside a CSV cell use ";" so the cell itself stays one column.
      genres: (cells[header.indexOf("genres")] ?? "")
        .split(";")
        .map((g) => g.trim())
        .filter(Boolean),
    });
  });
  return { rows, errors };
}

interface ProviderSearchState {
  query: string;
  results: MetadataImportSearchResultDto[];
  searched: boolean;
}

const EMPTY_SEARCH: ProviderSearchState = { query: "", results: [], searched: false };

function wizardFromSourceParam(raw: string | null): WizardId {
  return raw === "omdb" || raw === "csv" ? raw : "tmdb";
}

// useSearchParams requires a Suspense boundary for static prerendering in
// Next.js — the default export wraps the wizard (deep-scan build fix).
export default function ContentImportPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <ContentImportPageInner />
    </Suspense>
  );
}

function ContentImportPageInner(): JSX.Element {
  const searchParams = useSearchParams();
  // Deep-link support: /content/import?source=omdb|csv opens that wizard (deep-scan fix).
  const [wizard, setWizard] = useState<WizardId>(() =>
    wizardFromSourceParam(searchParams?.get("source") ?? null),
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdDraft, setCreatedDraft] = useState<{ id: string; slug: string; title: string } | null>(
    null,
  );

  // Per-source provider-search state (deep-scan fix: no TMDb/OMDb cross-contamination).
  const [searchBySource, setSearchBySource] = useState<Record<MetadataImportSource, ProviderSearchState>>({
    tmdb: EMPTY_SEARCH,
    omdb: EMPTY_SEARCH,
  });
  const searchRef = useRef(searchBySource);
  searchRef.current = searchBySource;
  const [searching, setSearching] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [selectedResult, setSelectedResult] = useState<{
    source: MetadataImportSource;
    result: MetadataImportSearchResultDto;
  } | null>(null);

  // Keep the tab in sync when navigating between ?source= links.
  const sourceParam = searchParams?.get("source") ?? null;
  useEffect(() => {
    setWizard(wizardFromSourceParam(sourceParam));
  }, [sourceParam]);

  // OMDb direct IMDb-id state
  const [imdbId, setImdbId] = useState("");
  const [importingImdb, setImportingImdb] = useState(false);

  // CSV state
  const [csvText, setCsvText] = useState("");
  const [csvPreview, setCsvPreview] = useState<{ rows: CsvRow[]; errors: string[] } | null>(null);
  const [csvResults, setCsvResults] = useState<
    Array<{ index: number; slug: string; status: string; titleId?: string; error?: string }> | null
  >(null);
  const [importingCsv, setImportingCsv] = useState(false);

  const activeWizard = useMemo(() => WIZARDS.find((w) => w.id === wizard)!, [wizard]);

  async function handleProviderSearch(event: FormEvent<HTMLFormElement>, source: MetadataImportSource) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setCreatedDraft(null);
    const currentQuery = searchRef.current[source].query;
    if (!currentQuery.trim()) {
      setErrorMessage("Enter a title to search the provider.");
      return;
    }
    setSearching(true);
    try {
      const res = await createAdminApiClient().adminSearchMetadataImport({
        source,
        query: currentQuery.trim(),
      });
      setSearchBySource((prev) => ({
        ...prev,
        [source]: { ...prev[source], results: res.data, searched: true },
      }));
    } catch (err) {
      setSearchBySource((prev) => ({
        ...prev,
        [source]: { ...prev[source], results: [], searched: false },
      }));
      setErrorMessage(err instanceof ApiClientError ? err.message : "Provider search failed.");
    } finally {
      setSearching(false);
    }
  }

  async function handleImportResult(source: MetadataImportSource, result: MetadataImportSearchResultDto) {
    setErrorMessage(null);
    setStatusMessage(null);
    setImportingId(result.externalId);
    try {
      const res = await createAdminApiClient().adminImportMetadataTitle({
        source,
        externalId: result.externalId,
        mediaType: result.mediaType,
      });
      setStatusMessage(`Created draft title ${res.data.title} (${res.data.slug}).`);
      setCreatedDraft({ id: res.data.id, slug: res.data.slug, title: res.data.title });
      setSelectedResult(null);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "Metadata import failed.");
    } finally {
      setImportingId(null);
    }
  }

  async function handleImportByImdbId(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    const trimmed = imdbId.trim();
    if (!/^tt\d{7,8}$/.test(trimmed)) {
      setErrorMessage("Enter a valid IMDb id such as tt0133093.");
      return;
    }
    setImportingImdb(true);
    try {
      const res = await createAdminApiClient().adminImportMetadataTitle({
        source: "omdb",
        externalId: trimmed,
      });
      setStatusMessage(`Created draft title ${res.data.title} (${res.data.slug}).`);
      setCreatedDraft({ id: res.data.id, slug: res.data.slug, title: res.data.title });
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "OMDb import failed.");
    } finally {
      setImportingImdb(false);
    }
  }

  function handleCsvFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      setCsvText(text);
      setCsvPreview(parseCsvText(text));
      setCsvResults(null);
    });
  }

  function handleCsvPreview() {
    setErrorMessage(null);
    setCsvPreview(parseCsvText(csvText));
    setCsvResults(null);
  }

  async function handleCsvImport() {
    if (!csvPreview || csvPreview.rows.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setImportingCsv(true);
    try {
      const res = await createAdminApiClient().adminImportTitlesCsv({
        rows: csvPreview.rows.map((row) => ({
          slug: row.slug,
          type: row.type,
          title: row.title,
          maturityRating: row.maturityRating,
          synopsis: row.synopsis ?? null,
          genres: row.genres ?? [],
        })),
      });
      setCsvResults(res.data);
      const created = res.data.filter((r) => r.status === "created").length;
      setStatusMessage(
        `CSV import complete: ${created} created, ${res.data.length - created} failed.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "CSV import failed.");
    } finally {
      setImportingCsv(false);
    }
  }

  function renderProviderWizard(source: MetadataImportSource) {
    const state = searchBySource[source];
    const confirmTarget =
      selectedResult && selectedResult.source === source ? selectedResult.result : null;
    return (
      <div className="admin-stack-md">
        <form
          onSubmit={(e) => void handleProviderSearch(e, source)}
          className="admin-form-grid-2"
        >
          <Input
            label={`Search ${source === "tmdb" ? "TMDb" : "OMDb"} by title`}
            name={`${source}ImportQuery`}
            value={state.query}
            onChange={(e) =>
              setSearchBySource((prev) => ({
                ...prev,
                [source]: { ...prev[source], query: e.target.value },
              }))
            }
            placeholder="The Matrix"
          />
          <Button type="submit" loading={searching} hint={`Search ${source.toUpperCase()}`}>
            Search {source === "tmdb" ? "TMDb" : "OMDb"}
          </Button>
        </form>

        {state.searched && state.results.length === 0 ? (
          <p>No {source.toUpperCase()} matches found. Try a different title.</p>
        ) : null}

        {state.results.length > 0 ? (
          <ul data-testid="metadata-import-results" className="admin-stack-md">
            {state.results.map((result) => (
              <li key={result.externalId} className="td-card">
                <strong>{result.title}</strong>
                {result.year ? <span> ({result.year})</span> : null}
                {result.synopsis ? <p>{result.synopsis}</p> : null}
                <div className="admin-row-actions">
                  <BadgeTag tone="neutral">{result.mediaType}</BadgeTag>
                  <Button
                    variant="secondary"
                    loading={importingId === result.externalId}
                    onClick={() => setSelectedResult({ source, result })}
                  >
                    Review {result.title}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        {confirmTarget ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-confirm-title"
            data-testid="import-confirm-dialog"
            className="td-card"
            onKeyDown={(e) => {
              if (e.key === "Escape") setSelectedResult(null);
            }}
          >
            <h2 id="import-confirm-title">
              Import {confirmTarget.title} as draft?
            </h2>
            <p>
              Creates a new draft title in the{" "}
              {mediaLibraryForType(confirmTarget.mediaType).label} library. Provider keys stay
              server-side.
            </p>
            <div className="admin-row-actions">
              <Button variant="secondary" onClick={() => setSelectedResult(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={importingId === confirmTarget.externalId}
                onClick={() => void handleImportResult(source, confirmTarget)}
              >
                Confirm Import {confirmTarget.title}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <AdminShell
      title="Import Content"
      requiredRoles={["content_editor", "reviewer_publisher", "super_admin"]}
    >
      <div className="admin-stack-lg">
        <section aria-labelledby="content-import-heading">
          <h1 id="content-import-heading" className="admin-page-title">
            Import Content
          </h1>
          <p className="admin-page-subtitle">
            Use a wizard to add draft titles from TMDb, OMDb, or a CSV file. Imported titles land
            in their media library as drafts.
          </p>
        </section>

        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {createdDraft ? (
          <p data-testid="created-draft-link">
            Draft created:{" "}
            <Link href={`/content/${createdDraft.id}`}>Open {createdDraft.title}</Link>
          </p>
        ) : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}

        <nav aria-label="Import wizards" className="admin-tabs" role="tablist">
          {WIZARDS.map((w) => (
            <button
              key={w.id}
              type="button"
              role="tab"
              id={`wizard-tab-${w.id}`}
              aria-selected={wizard === w.id}
              aria-controls={`wizard-panel-${w.id}`}
              className="admin-tab"
              data-active={wizard === w.id ? "true" : "false"}
              onClick={() => {
                setWizard(w.id);
                setSelectedResult(null);
              }}
            >
              {w.label}
            </button>
          ))}
        </nav>

        <section
          id={`wizard-panel-${wizard}`}
          role="tabpanel"
          aria-labelledby={`wizard-tab-${wizard}`}
          className="td-card"
        >
          <Card title={activeWizard.label}>
            <p style={{ marginTop: 0 }}>{activeWizard.blurb}</p>

            {wizard === "tmdb" ? (
              <div data-testid="tmdb-import-wizard">{renderProviderWizard("tmdb")}</div>
            ) : null}

            {wizard === "omdb" ? (
              <div data-testid="omdb-import-wizard" className="admin-stack-md">
                {renderProviderWizard("omdb")}
                <form
                  onSubmit={(e) => void handleImportByImdbId(e)}
                  className="admin-form-grid-2"
                >
                  <Input
                    label="IMDb ID"
                    name="imdbId"
                    value={imdbId}
                    onChange={(e) => setImdbId(e.target.value)}
                    placeholder="tt0133093"
                  />
                  <Button type="submit" loading={importingImdb} hint="Import by IMDb ID">
                    Import by IMDb ID
                  </Button>
                </form>
              </div>
            ) : null}

            {wizard === "csv" ? (
              <div data-testid="csv-import-wizard" className="admin-stack-md">
                <p>
                  Columns: <code>slug,type,title,maturityRating,synopsis,genres</code> (genres
                  separated by <code>;</code>). Rows are validated and created as drafts; failures
                  are reported per row.
                </p>
                <label htmlFor="csv-file" className="td-field">
                  <span className="td-label">CSV file</span>
                  <input
                    id="csv-file"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCsvFile}
                  />
                </label>
                <label htmlFor="csv-text" className="td-field">
                  <span className="td-label">Or paste CSV content</span>
                  <textarea
                    id="csv-text"
                    rows={6}
                    className="td-input"
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder={"slug,type,title,maturityRating\nthe-matrix,movie,The Matrix,r"}
                  />
                </label>
                <Button variant="secondary" onClick={handleCsvPreview}>
                  Preview CSV
                </Button>

                {csvPreview ? (
                  <div data-testid="csv-preview">
                    {csvPreview.errors.length > 0 ? (
                      <ul>
                        {csvPreview.errors.map((err) => (
                          <li key={err}>{err}</li>
                        ))}
                      </ul>
                    ) : null}
                    {csvPreview.rows.length > 0 ? (
                      <>
                        <p>{csvPreview.rows.length} valid row(s) ready to import.</p>
                        <table className="admin-table-clean">
                          <thead>
                            <tr>
                              <th scope="col">Slug</th>
                              <th scope="col">Type</th>
                              <th scope="col">Title</th>
                              <th scope="col">Library</th>
                            </tr>
                          </thead>
                          <tbody>
                            {csvPreview.rows.map((row) => (
                              <tr key={row.slug}>
                                <td>{row.slug}</td>
                                <td>{row.type}</td>
                                <td>{row.title}</td>
                                <td>{mediaLibraryForType(row.type).label}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <Button
                          variant="primary"
                          loading={importingCsv}
                          onClick={() => void handleCsvImport()}
                        >
                          Import {csvPreview.rows.length} Title(s)
                        </Button>
                      </>
                    ) : null}
                  </div>
                ) : null}

                {csvResults ? (
                  <ul data-testid="csv-import-results">
                    {csvResults.map((r) => (
                      <li key={r.index}>
                        {r.slug}: {r.status}
                        {r.titleId ? (
                          <>
                            {" "}
                            — <Link href={`/content/${r.titleId}`}>Open draft</Link>
                          </>
                        ) : null}
                        {r.error ? ` — ${r.error}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </Card>
        </section>

        <p>
          <Link href="/content">Back to Movies library</Link>
        </p>
      </div>
    </AdminShell>
  );
}
