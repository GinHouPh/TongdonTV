"use client";

import { useState, type FormEvent, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type {
  MetadataImportMediaType,
  MetadataImportSearchResultDto,
  MetadataImportSource,
  TitleType,
} from "@tongdontv/react-shared-models";
import { BadgeTag, Button, Card, Input } from "@tongdontv/react-design-system";
import { createAdminApiClient } from "@/lib/api";
import { TITLE_TYPES } from "@/lib/content-helpers";

interface PrepGatherPanelProps {
  stagedKeys: ReadonlySet<string>;
  onStageSearchResults: (results: MetadataImportSearchResultDto[]) => void;
  onQuickAddTitles: (titles: string[], type: TitleType) => void;
}

export function PrepGatherPanel({
  stagedKeys,
  onStageSearchResults,
  onQuickAddTitles,
}: PrepGatherPanelProps): JSX.Element {
  const [source, setSource] = useState<MetadataImportSource>("tmdb");
  const [mediaType, setMediaType] = useState<MetadataImportMediaType>("movie");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<MetadataImportSearchResultDto[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [pasteText, setPasteText] = useState("");
  const [pasteType, setPasteType] = useState<TitleType>("movie");

  function hitKey(r: MetadataImportSearchResultDto): string {
    return `${r.source}:${r.externalId}`;
  }

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) {
      setSearchError("Enter a movie or TV show title to search.");
      return;
    }
    setSearchError(null);
    setSearching(true);
    try {
      const res = await createAdminApiClient().adminSearchMetadataImport({
        source,
        query: query.trim(),
        mediaType,
      });
      setResults(res.data);
      setSelected(new Set());
    } catch (err) {
      setResults([]);
      setSearchError(
        err instanceof ApiClientError ? err.message : "Provider search failed.",
      );
    } finally {
      setSearching(false);
    }
  }

  function toggleHit(key: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  function stageSelected() {
    const picked = results.filter((r) => selected.has(hitKey(r)));
    if (picked.length === 0) return;
    onStageSearchResults(picked);
    setSelected(new Set());
  }

  function stageAll() {
    if (results.length === 0) return;
    onStageSearchResults(results);
    setSelected(new Set());
  }

  function handleQuickPaste() {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    onQuickAddTitles(lines, pasteType);
    setPasteText("");
  }

  return (
    <div className="admin-stack-md" data-testid="prep-gather-panel">
      <Card>
        <div className="admin-stack-sm">
          <div className="admin-row-actions">
            <strong>1. Fetch from TMDb / OMDb</strong>
            <span className="admin-muted-small">
              Search and queue items into your preparation table without creating drafts yet.
            </span>
          </div>

          <form onSubmit={handleSearch} className="admin-row-actions">
            <select
              aria-label="Metadata source"
              className="admin-select"
              value={source}
              onChange={(e) => setSource(e.target.value as MetadataImportSource)}
            >
              <option value="tmdb">TMDb</option>
              <option value="omdb">OMDb</option>
            </select>
            <select
              aria-label="Media type"
              className="admin-select"
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value as MetadataImportMediaType)}
            >
              <option value="movie">Movies</option>
              <option value="series">TV Shows</option>
            </select>
            <Input
              label="Search title"
              aria-label="Search provider title"
              placeholder="Search TMDb/OMDb (e.g. Inception, Breaking Bad)…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Button type="submit" disabled={searching}>
              {searching ? "Searching…" : "Search"}
            </Button>
          </form>

          {searchError ? (
            <p role="alert" className="admin-error-text">
              {searchError}
            </p>
          ) : null}

          {results.length > 0 ? (
            <div className="admin-stack-sm" data-testid="prep-search-results">
              <div className="admin-row-actions">
                <span className="admin-muted-small">
                  {results.length} result(s) · {selected.size} selected
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={selected.size === 0}
                  onClick={stageSelected}
                >
                  Add Selected to Prep ({selected.size})
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={stageAll}
                >
                  Add All ({results.length})
                </Button>
              </div>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th style={{ width: 36 }}>Pick</th>
                      <th>Title</th>
                      <th>Type</th>
                      <th>Year</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r) => {
                      const k = hitKey(r);
                      const alreadyStaged = stagedKeys.has(k);
                      return (
                        <tr key={k}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Select ${r.title}`}
                              checked={selected.has(k)}
                              onChange={(e) => toggleHit(k, e.target.checked)}
                            />
                          </td>
                          <td>
                            <strong>{r.title}</strong>
                            {r.synopsis ? (
                              <div className="admin-muted-small">
                                {r.synopsis.slice(0, 110)}
                                {r.synopsis.length > 110 ? "…" : ""}
                              </div>
                            ) : null}
                          </td>
                          <td>{r.mediaType === "series" ? "TV Show" : "Movie"}</td>
                          <td>{r.year ?? "—"}</td>
                          <td>
                            {alreadyStaged ? (
                              <BadgeTag tone="success">Staged</BadgeTag>
                            ) : (
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => onStageSearchResults([r])}
                              >
                                + Stage
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </Card>

      <Card>
        <div className="admin-stack-sm">
          <div className="admin-row-actions">
            <strong>Quick Add Titles (No Excel Needed)</strong>
            <span className="admin-muted-small">
              Paste one title per line to stage custom entries directly into the prep grid.
            </span>
          </div>
          <div className="admin-row-actions">
            <select
              aria-label="Quick add type"
              className="admin-select"
              value={pasteType}
              onChange={(e) => setPasteType(e.target.value as TitleType)}
            >
              {TITLE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <textarea
              aria-label="Paste titles one per line"
              className="admin-textarea"
              rows={2}
              placeholder="Paste titles (one per line)…"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={!pasteText.trim()}
              onClick={handleQuickPaste}
            >
              Stage Lines
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
