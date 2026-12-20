"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import { Button, Card, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { mediaLibraryForType, type MediaLibraryConfig } from "@/lib/content-helpers";
import { parseCsvText, type CsvRow } from "./csv-import";

interface CsvImportWizardProps {
  /** CR-032 follow-up: embedded in one library page; rows must use this
   *  library's types and default to its create type. Omit on legacy pages. */
  library?: MediaLibraryConfig;
  /** Called after at least one draft is created so the hosting library page
   *  can refresh its table. */
  onImported?: () => void | Promise<void>;
}

export function CsvImportWizard({ library, onImported }: CsvImportWizardProps = {}): JSX.Element {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [csvText, setCsvText] = useState("");
  const [csvPreview, setCsvPreview] = useState<{ rows: CsvRow[]; errors: string[] } | null>(null);
  const [csvResults, setCsvResults] = useState<
    Array<{ index: number; slug: string; status: string; titleId?: string; error?: string }> | null
  >(null);
  const [importingCsv, setImportingCsv] = useState(false);

  function handleCsvFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      setCsvText(text);
      setCsvPreview(parseCsvText(text, library?.types, library?.defaultCreateType));
      setCsvResults(null);
      setErrorMessage(null);
      setStatusMessage(null);
    });
  }

  function handleCsvPreview() {
    setErrorMessage(null);
    setStatusMessage(null);
    setCsvPreview(parseCsvText(csvText, library?.types, library?.defaultCreateType));
    setCsvResults(null);
  }

  async function handleCsvImport() {
    if (!csvPreview || csvPreview.rows.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setImportingCsv(true);
    try {
      const res = await createAdminApiClient().adminImportTitlesCsv({
        // Forward every defined field: the server validates each row against
        // TitleWriteSchema, so CSV columns and TMDb metadata stay in lockstep.
        rows: csvPreview.rows.map((row) => ({
          ...row,
          synopsis: row.synopsis ?? null,
          genres: row.genres ?? [],
        })),
      });
      setCsvResults(res.data);
      const created = res.data.filter((r) => r.status === "created").length;
      setStatusMessage(
        `CSV import complete: ${created} created, ${res.data.length - created} failed.` +
          (created > 0 ? " View drafts below." : ""),
      );
      if (created > 0) void onImported?.();
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : "CSV import failed.");
    } finally {
      setImportingCsv(false);
    }
  }

  return (
    <Card title="CSV Import">
      <div data-testid="csv-import-wizard" className="admin-stack-md">
        <p>
          {library ? (
            <>
              This import adds titles to the <strong>{library.label}</strong> library only — every
              row must use one of: <code>{library.types.join(", ")}</code> (rows with a blank type
              default to <code>{library.defaultCreateType}</code>).
            </>
          ) : null}{" "}
          Required columns: <code>slug,type,title,maturityRating</code>. Optional columns match
          the TMDb metadata model (see TitleMetadataDto):{" "}
          <code>
            synopsis,genres,year,runtimeMinutes,rating,voteCount,tmdbId,imdbId,tagline,
            originalTitle,originalLanguage,releaseStatus,releaseDate,lastAirDate,posterUrl,
            backdropUrl,homepage,budget,revenue,popularity,originCountries,languages,
            productionCompanies,productionCountries,spokenLanguages,collectionName,
            numberOfSeasons,numberOfEpisodes,inProduction,networks,castCrew,streamUrl,
            channelNumber
          </code>{" "}
          — list columns use <code>;</code> separators; <code>castCrew</code> uses{" "}
          <code>Name:Role;…</code>. Rows are validated and created as drafts; failures are
          reported per row.
        </p>
        {statusMessage ? <Toast tone="success" message={statusMessage} /> : null}
        {errorMessage ? <Toast tone="danger" message={errorMessage} /> : null}
        <label htmlFor="csv-file" className="td-field">
          <span className="td-label">CSV file</span>
          <input id="csv-file" type="file" accept=".csv,text/csv" onChange={handleCsvFile} />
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
                <Button variant="primary" loading={importingCsv} onClick={() => void handleCsvImport()}>
                  Import {csvPreview.rows.length} Title(s)
                </Button>
              </>
            ) : null}
          </div>
        ) : null}

        {csvResults ? (
          <div data-testid="csv-import-results">
            {csvResults.some((r) => r.titleId) ? (
              <p className="admin-row-actions">
                <Button
                  variant="primary"
                  onClick={async () => {
                    await onImported?.();
                    const heading = document.getElementById("content-library-heading");
                    if (heading) {
                      heading.scrollIntoView({ block: "start" });
                    } else if (library) {
                      // Standalone import page: link back to the library list.
                      window.location.href = library.route;
                    }
                  }}
                >
                  View drafts
                </Button>
              </p>
            ) : null}
            <ul>
              {csvResults.map((r) => (
                <li key={r.index}>
                  {r.slug}: {r.status}
                  {r.titleId ? (
                    <>
                      {" "}— <Link href={`/content/${r.titleId}`}>Open draft</Link>
                    </>
                  ) : null}
                  {r.error ? ` — ${r.error}` : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
