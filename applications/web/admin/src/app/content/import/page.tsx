"use client";

import Link from "next/link";
import { useMemo, useState, type ChangeEvent, type FormEvent, type JSX } from "react";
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

/** Minimal CSV parser: header row + comma cells (quoted cells with commas supported). */
function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseCsvText(raw: string): { rows: CsvRow[]; errors: string[] } {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { rows: [], errors: ["CSV is empty."] };
  const header = splitCsvLine(lines[0]!).map((h) => h.toLowerCase());
  const slugIdx = header.indexOf("slug");
  const typeIdx = header.indexOf("type");
  const titleIdx = header.indexOf("title");
  const maturityIdx = header.indexOf("maturityrating");
  if (slugIdx < 0 || titleIdx < 0) {
    return { rows: [], errors: ["CSV header must include slug and title columns."] };
  }
  const rows: CsvRow[] = [];
  const errors: string[] = [];
  lines.slice(1).forEach((line, index) => {
    const cells = splitCsvLine(line);
    const slug = cells[slugIdx] ?? "";
    const title = cells[titleIdx] ?? "";
    const type = (typeIdx >= 0 ? cells[typeIdx] : "") || "movie";
    if (!slug || !title) {
      errors.push(`Row ${index + 2}: slug and title are required.`);
      return;
    }
    if (!(TITLE_TYPES as readonly string[]).includes(type)) {
      errors.push(`Row ${index + 2}: unknown type "${type}".`);
      return;
    }
    rows.push({
      slug,
      type,
      title,
      maturityRating: (maturityIdx >= 0 ? cells[maturityIdx] : "") || "pg13",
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

export default function ContentImportPage(): JSX.Element {
  const [wizard, setWizard] = useState<WizardId>("tmdb");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Shared provider-search state (TMDb / OMDb step 1)
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MetadataImportSearchResultDto[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [selectedResult, setSelectedResult] = useState<MetadataImportSearchResultDto | null>(null);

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
    if (!query.trim()) {
      setErrorMessage("Enter a title to search the provider.");
      return;
    }
    setSearching(true);
    try {
      const res = await createAdminApiClient().adminSearchMetadataImport({
        source,
        query: query.trim(),
      });
      setResults(res.data);
      setSearched(true);
    } catch (err) {
      setResults([]);
      setSearched(false);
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
    return (
      <div className="admin-stack-md">
        <form
          onSubmit={(e) => void handleProviderSearch(e, source)}
          className="admin-form-grid-2"
        >
          <Input
            label={`Search ${source === "tmdb" ? "TMDb" : "OMDb"} by title`}
            name={`${source}ImportQuery`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="The Matrix"
          />
          <Button type="submit" loading={searching} hint={`Search ${source.toUpperCase()}`}>
            Search {source === "tmdb" ? "TMDb" : "OMDb"}
          </Button>
        </form>

        {searched && results.length === 0 ? (
          <p>No {source.toUpperCase()} matches found. Try a different title.</p>
        ) : null}

        {results.length > 0 ? (
          <ul data-testid="metadata-import-results" className="admin-stack-md">
            {results.map((result) => (
              <li key={result.externalId} className="td-card">
                <strong>{result.title}</strong>
                {result.year ? <span> ({result.year})</span> : null}
                {result.synopsis ? <p>{result.synopsis}</p> : null}
                <div className="admin-row-actions">
                  <BadgeTag tone="neutral">{result.mediaType}</BadgeTag>
                  <Button
                    variant="secondary"
                    loading={importingId === result.externalId}
                    onClick={() => setSelectedResult(result)}
                  >
                    Review {result.title}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        {selectedResult ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-confirm-title"
            data-testid="import-confirm-dialog"
            className="td-card"
          >
            <h2 id="import-confirm-title">
              Import {selectedResult.title} as draft?
            </h2>
            <p>
              Creates a new draft title in the{" "}
              {mediaLibraryForType(selectedResult.mediaType).label} library. Provider keys stay
              server-side.
            </p>
            <div className="admin-row-actions">
              <Button variant="secondary" onClick={() => setSelectedResult(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={importingId === selectedResult.externalId}
                onClick={() => void handleImportResult(source, selectedResult)}
              >
                Confirm Import {selectedResult.title}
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
