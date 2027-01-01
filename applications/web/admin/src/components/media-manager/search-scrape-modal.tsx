"use client";

import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  MetadataImportSearchResultDto,
  MetadataImportSource,
  TitleDetailDto,
} from "@tongdontv/react-shared-models";
import { Button, Input, Toast } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";

type ScrapeField = "title" | "synopsis" | "year" | "posterUrl";

const SCRAPE_FIELDS: readonly { id: ScrapeField; label: string }[] = [
  { id: "title", label: "Title" },
  { id: "synopsis", label: "Plot / Synopsis" },
  { id: "year", label: "Year" },
  { id: "posterUrl", label: "Poster" },
];

interface SearchScrapeModalProps {
  title: TitleDetailDto;
  onClose: () => void;
  onScraped: (updated: TitleDetailDto) => void;
}

export function SearchScrapeModal({
  title,
  onClose,
  onScraped,
}: SearchScrapeModalProps): JSX.Element {
  const [source, setSource] = useState<MetadataImportSource>("tmdb");
  const [query, setQuery] = useState(title.title);
  const [searching, setSearching] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<MetadataImportSearchResultDto[]>([]);
  const [selectedHit, setSelectedHit] =
    useState<MetadataImportSearchResultDto | null>(null);
  const [fields, setFields] = useState<Set<ScrapeField>>(
    new Set(["title", "synopsis", "year", "posterUrl"]),
  );
  const [doNotOverwrite, setDoNotOverwrite] = useState(true);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await createAdminApiClient().adminSearchMetadataImport({
        source,
        query: query.trim(),
        mediaType: title.type === "series" ? "series" : "movie",
      });
      setResults(res.data);
      setSelectedHit(res.data[0] ?? null);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Scraper search failed.",
      );
    } finally {
      setSearching(false);
    }
  }

  function toggleField(f: ScrapeField) {
    setFields((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });
  }

  async function handleApply() {
    if (!selectedHit) return;
    setApplying(true);
    setError(null);
    try {
      const nextTitle =
        fields.has("title") && (!doNotOverwrite || !title.title.trim())
          ? selectedHit.title
          : title.title;
      const nextSynopsis =
        fields.has("synopsis") &&
        selectedHit.synopsis &&
        (!doNotOverwrite || !title.synopsis?.trim())
          ? selectedHit.synopsis
          : title.synopsis ?? null;
      const nextYear =
        fields.has("year") &&
        selectedHit.year !== undefined &&
        (!doNotOverwrite || !title.metadata?.year)
          ? selectedHit.year
          : title.metadata?.year ?? null;
      const nextPoster =
        fields.has("posterUrl") &&
        selectedHit.posterUrl &&
        (!doNotOverwrite || !title.metadata?.posterUrl?.trim())
          ? selectedHit.posterUrl
          : title.metadata?.posterUrl ?? null;

      const res = await createAdminApiClient().adminUpdateTitle(title.id, {
        slug: title.slug,
        type: title.type,
        title: nextTitle,
        synopsis: nextSynopsis,
        maturityRating: title.maturityRating,
        metadata: {
          year: nextYear,
          posterUrl: nextPoster,
          ...(source === "tmdb" ? { tmdbId: selectedHit.externalId } : {}),
          ...(source === "omdb" ? { imdbId: selectedHit.externalId } : {}),
        },
        version: title.version ?? 1,
      });
      onScraped(res.data);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to apply scrape.",
      );
    } finally {
      setApplying(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Search and scrape: ${title.title}`}
      data-testid="search-scrape-modal"
      className="mm-modal-backdrop"
    >
      <div className="mm-modal-dialog">
          <div className="admin-stack-md">
            <div className="admin-row-actions">
              <strong>Search &amp; Scrape — {title.title}</strong>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
            </div>

            <form onSubmit={handleSearch} className="admin-row-actions">
              <select
                aria-label="Scraper provider"
                className="admin-select"
                value={source}
                onChange={(e) => setSource(e.target.value as MetadataImportSource)}
              >
                <option value="tmdb">themoviedb.org</option>
                <option value="omdb">omdbapi.com</option>
              </select>
              <Input
                label="Search query"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <Button type="submit" disabled={searching}>
                {searching ? "Searching…" : "Search"}
              </Button>
            </form>

            {error ? <Toast tone="danger" message={error} /> : null}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.2fr)",
                gap: "1rem",
                alignItems: "start",
              }}
            >
              <div className="admin-table-wrap">
                <table className="admin-table" data-testid="scrape-results-table">
                  <thead>
                    <tr>
                      <th>Search result</th>
                      <th>Year</th>
                      <th>ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="admin-muted-small">
                          Run a search to view provider matches.
                        </td>
                      </tr>
                    ) : (
                      results.map((r) => {
                        const active =
                          selectedHit?.externalId === r.externalId &&
                          selectedHit?.source === r.source;
                        return (
                          <tr
                            key={`${r.source}:${r.externalId}`}
                            style={{
                              cursor: "pointer",
                              background: active
                                ? "rgba(225, 29, 72, 0.12)"
                                : undefined,
                            }}
                            onClick={() => setSelectedHit(r)}
                          >
                            <td>{r.title}</td>
                            <td>{r.year ?? "—"}</td>
                            <td>{r.externalId}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="admin-stack-xs" data-testid="scrape-preview">
                {selectedHit ? (
                  <>
                    <strong>
                      {selectedHit.title}
                      {selectedHit.year ? ` (${selectedHit.year})` : ""}
                    </strong>
                    {selectedHit.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selectedHit.posterUrl}
                        alt={selectedHit.title}
                        style={{ maxHeight: 160, borderRadius: 8, width: "fit-content" }}
                      />
                    ) : null}
                    <p className="admin-muted-small">
                      {selectedHit.synopsis || "No synopsis returned."}
                    </p>
                  </>
                ) : (
                  <p className="admin-muted-small">Select a search result to preview.</p>
                )}
              </div>
            </div>

            <div className="admin-stack-xs">
              <strong className="admin-muted-small">Scrape following items</strong>
              <div className="admin-row-actions">
                {SCRAPE_FIELDS.map((f) => (
                  <label key={f.id} className="admin-muted-small">
                    <input
                      type="checkbox"
                      checked={fields.has(f.id)}
                      onChange={() => toggleField(f.id)}
                    />{" "}
                    {f.label}
                  </label>
                ))}
              </div>
              <label className="admin-muted-small">
                <input
                  type="checkbox"
                  checked={doNotOverwrite}
                  onChange={(e) => setDoNotOverwrite(e.target.checked)}
                />{" "}
                Do not overwrite existing data
              </label>
            </div>

            <div className="admin-row-actions" style={{ justifyContent: "flex-end" }}>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={applying || !selectedHit}
                onClick={handleApply}
              >
                {applying ? "Applying…" : "OK (Apply Scrape)"}
              </Button>
            </div>
          </div>
      </div>
    </div>
  );
}
