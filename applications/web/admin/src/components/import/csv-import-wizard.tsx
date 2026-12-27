"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import { BadgeTag, Button, Card, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { mediaLibraryForType, type MediaLibraryConfig } from "@/lib/content-helpers";
import { parseCsvText, type CsvRow } from "./csv-import";
import {
  ImportedItemsPanel,
  ImportProgressBanner,
  type ImportedDraftRecord,
  type ImportProgressState,
} from "./import-progress";

/** Sample CSV per library: required columns plus the key optional metadata
 *  columns. List cells are `;`-separated; `castCrew` is `Name:Role;…`.
 *  Every sample is checked by the preview (`parseCsvText`) before import. */
export const SAMPLE_CSV_BY_LIBRARY: Record<string, string> = {
  movies: [
    "slug,type,title,maturityRating,synopsis,genres,year,runtimeMinutes,rating,voteCount,tmdbId,imdbId,tagline,originalTitle,originalLanguage,releaseDate,posterUrl,backdropUrl,homepage,originCountries,languages,productionCompanies,collectionName,castCrew",
    'the-matrix,movie,The Matrix,r,"A computer hacker learns the shocking truth about his reality.",Action;Sci-Fi,1999,136,8.7,24000,603,tt0133093,Welcome to the Real World,The Matrix,en,1999-03-31,https://example.com/posters/the-matrix.jpg,https://example.com/backdrops/the-matrix.jpg,https://example.com/movies/the-matrix,US,en,Warner Bros.,The Matrix Collection,Keanu Reeves:Neo;Laurence Fishburne:Morpheus',
    'spirited-away,movie,Spirited Away,pg,"A young girl wanders into a bathhouse for spirits.",Animation;Adventure;Family,2001,125,8.6,15000,129,tt0245429,The tunnel led Chihiro to a mysterious town,Spirited Away,ja,2001-07-20,https://example.com/posters/spirited-away.jpg,https://example.com/backdrops/spirited-away.jpg,,JP,ja,Studio Ghibli,,Rumi Hiiragi:Chihiro;Miyu Irino:Haku',
  ].join("\n"),
  tv: [
    "slug,type,title,maturityRating,synopsis,genres,year,rating,voteCount,tmdbId,imdbId,originalTitle,originalLanguage,releaseDate,lastAirDate,posterUrl,originCountries,languages,networks,numberOfSeasons,numberOfEpisodes,inProduction,castCrew",
    'breaking-bad,series,Breaking Bad,tv14,"A chemistry teacher turned meth kingpin.",Crime;Drama;Thriller,2008,9.5,22000,1396,tt0903747,Breaking Bad,en,2008-01-20,2013-09-29,https://example.com/posters/breaking-bad.jpg,US,en,AMC,5,62,true,Bryan Cranston:Walter White;Anna Gunn:Skyler White',
    'galaxy-chronicles-s1,season,Galaxy Chronicles Season 1,pg13,"The crew of the Meridian begins its voyage.",Sci-Fi;Adventure,2024,8.9,3200,,,Galaxy Chronicles,en,2024-02-01,2024-04-25,,US,en,StreamOne,1,8,true,Aria Lin:Captain Vale',
    'galaxy-pilot,episode,Galaxy Pilot,pg13,"The Meridian answers a distress call from a lost colony.",Sci-Fi;Adventure,2024,9.1,1800,,,,2024-02-01,,,,,,,,,false,Aria Lin:Captain Vale;Sam Park:Director',
  ].join("\n"),
  live: [
    "slug,type,title,maturityRating,synopsis,genres,channelNumber,streamUrl,originalLanguage,originCountries",
    'world-news-24,live_tv,World News 24,pg,"24-hour world news channel.",News;Live,101,https://streams.example.com/news24/index.m3u8,en,US',
    'sports-arena,live_tv,Sports Arena Live,pg,"Live sports coverage and analysis.",Sports;Live,202,https://streams.example.com/sports/index.m3u8,en,GB',
    'cinema-classics,live_tv,Cinema Classics,pg13,"Classic films around the clock.",Movies;Live,303,https://streams.example.com/cinema/index.m3u8,en,US',
  ].join("\n"),
  videos: [
    "slug,type,title,maturityRating,synopsis,genres,year,runtimeMinutes,posterUrl,homepage",
    'the-matrix-official-trailer,trailer,The Matrix Official Trailer,pg13,"The theatrical trailer for The Matrix.",Action;Sci-Fi,1999,2,https://example.com/posters/matrix-trailer.jpg,https://example.com/trailers/the-matrix',
    'midnight-drive-audio,audio,Midnight Drive (Audio),pg,"Original synthwave track from the Midnight Drive session.",Electronic;Audio,2024,4,https://example.com/posters/midnight-drive.jpg,',
  ].join("\n"),
  shorts: [
    "slug,type,title,maturityRating,synopsis,genres,year,runtimeMinutes,posterUrl",
    'city-in-sixty-seconds,short,City in Sixty Seconds,pg,"A vertical tour of the city from dawn to midnight.",Documentary;Travel,2024,1,https://example.com/posters/city-sixty.jpg',
    'one-minute-chef,short,One-Minute Chef: Pasta,g,"Perfect pasta in sixty seconds.",Food;How-To,2024,1,https://example.com/posters/one-minute-chef.jpg',
  ].join("\n"),
};

interface CsvImportWizardProps {
  /** CR-032 follow-up: embedded in one library page; rows must use this
   *  library's types and default to its create type. Omit on legacy pages. */
  library?: MediaLibraryConfig;
  /** Called after at least one draft is created so the hosting library page
   *  can refresh its table. */
  onImported?: () => void | Promise<void>;
  /** Optional shared session list from ImportWizardPage. */
  sessionImported?: ImportedDraftRecord[];
  onItemsImported?: (items: ImportedDraftRecord[]) => void;
  onClearImported?: () => void;
}

export function CsvImportWizard({
  library,
  onImported,
  sessionImported,
  onItemsImported,
  onClearImported,
}: CsvImportWizardProps = {}): JSX.Element {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [csvText, setCsvText] = useState("");
  const [csvPreview, setCsvPreview] = useState<{ rows: CsvRow[]; errors: string[] } | null>(null);
  const [csvResults, setCsvResults] = useState<
    Array<{ index: number; slug: string; status: string; titleId?: string; error?: string }> | null
  >(null);
  const [importingCsv, setImportingCsv] = useState(false);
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

  const sampleCsv = library ? SAMPLE_CSV_BY_LIBRARY[library.id] : undefined;

  function useSampleCsv() {
    if (!sampleCsv) return;
    setCsvText(sampleCsv);
    setCsvPreview(parseCsvText(sampleCsv, library?.types, library?.defaultCreateType));
    setCsvResults(null);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  function downloadSampleCsv() {
    if (!sampleCsv || !library) return;
    const url = URL.createObjectURL(new Blob([sampleCsv], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `sample-${library.id}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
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
    setProgress({
      active: true,
      label: `Importing ${csvPreview.rows.length} CSV title(s)…`,
      detail: `Validating rows and creating drafts in ${library?.label ?? "catalog"}…`,
      total: csvPreview.rows.length,
    });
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
      const createdRows = res.data.filter((r) => r.status === "created");
      const created = createdRows.length;
      const failed = res.data.length - created;
      setStatusMessage(
        `CSV import complete: ${created} created, ${failed} failed.` +
          (created > 0 ? " View drafts below." : ""),
      );
      setProgress({
        active: false,
        label: `CSV import complete: ${created} of ${res.data.length} created`,
        total: res.data.length,
        completed: created,
        failed,
      });
      const titleBySlug = new Map(csvPreview.rows.map((row) => [row.slug, row.title]));
      recordImported(
        createdRows.map((r) => ({
          id: r.titleId ?? "",
          title: titleBySlug.get(r.slug) ?? r.slug,
          slug: r.slug,
          source: "csv" as const,
        })),
      );
      if (created > 0) void onImported?.();
    } catch (err) {
      setProgress({
        active: false,
        label: "CSV import failed",
        total: csvPreview.rows.length,
        completed: 0,
        failed: csvPreview.rows.length,
      });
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
        <div className="admin-row-actions">
          <Button variant="secondary" onClick={handleCsvPreview}>
            Preview CSV
          </Button>
          {sampleCsv ? (
            <>
              <Button variant="secondary" onClick={useSampleCsv}>
                Use sample CSV
              </Button>
              <Button variant="ghost" onClick={downloadSampleCsv}>
                Download sample (.csv)
              </Button>
            </>
          ) : null}
        </div>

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
                    if (library) {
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
                <li key={r.index} className="admin-row-actions">
                  <BadgeTag tone={r.status === "created" ? "success" : "coral"}>
                    {r.status === "created" ? "Created" : "Failed"}
                  </BadgeTag>
                  <span>
                    {r.slug}: {r.status}
                  </span>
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
