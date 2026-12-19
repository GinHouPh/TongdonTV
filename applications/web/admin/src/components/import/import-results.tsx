"use client";

import type { JSX } from "react";
import type { MetadataImportSearchResultDto } from "@tongdontv/react-shared-models";
import { BadgeTag, Button } from "@tongdontv/react-design-system";
import { mediaLibraryForType } from "@/lib/content-helpers";

export type ImportResultsViewMode = "table" | "list" | "cards";

export const IMPORT_VIEW_MODES: readonly { id: ImportResultsViewMode; label: string }[] = [
  { id: "table", label: "Table" },
  { id: "list", label: "List" },
  { id: "cards", label: "Cards" },
];

export function mediaTypeLabel(mediaType: string): string {
  return mediaType === "series" ? "TV Show" : mediaType === "movie" ? "Movie" : mediaType;
}

export function resultKey(result: MetadataImportSearchResultDto): string {
  return `${result.source}:${result.externalId}`;
}

function PosterThumb({ result, size }: { result: MetadataImportSearchResultDto; size: "sm" | "lg" }): JSX.Element {
  if (!result.posterUrl) {
    return (
      <span className={`admin-poster-thumb admin-poster-thumb--${size}`} aria-hidden="true">
        {result.title.charAt(0).toUpperCase()}
      </span>
    );
  }
  return (
    // Provider artwork URL (TMDb/OMDb CDN) — plain <img> keeps it simple.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={`admin-poster-thumb admin-poster-thumb--${size}`}
      src={result.posterUrl}
      alt=""
      loading="lazy"
    />
  );
}

interface ResultsProps {
  results: MetadataImportSearchResultDto[];
  viewMode: ImportResultsViewMode;
  selected: ReadonlySet<string>;
  onToggle: (result: MetadataImportSearchResultDto, checked: boolean) => void;
  onToggleAll: (checked: boolean) => void;
  importingId: string | null;
  importingSelection: boolean;
  onImportOne: (result: MetadataImportSearchResultDto) => void;
  onImportSelected: () => void;
}

export function ImportResults(props: ResultsProps): JSX.Element {
  const {
    results,
    viewMode,
    selected,
    onToggle,
    onToggleAll,
    importingId,
    importingSelection,
    onImportOne,
    onImportSelected,
  } = props;
  const allSelected = results.length > 0 && results.every((r) => selected.has(resultKey(r)));
  const someSelected = results.some((r) => selected.has(resultKey(r)));

  const selectAllCheckbox = (
    <input
      type="checkbox"
      aria-label="Select all results"
      checked={allSelected}
      ref={(el) => {
        if (el) el.indeterminate = someSelected && !allSelected;
      }}
      onChange={(e) => onToggleAll(e.target.checked)}
    />
  );

  const importSelectedButton = (
    <Button
      variant="primary"
      loading={importingSelection}
      disabled={selected.size === 0}
      onClick={onImportSelected}
    >
      Import Selected ({selected.size})
    </Button>
  );

  if (viewMode === "table") {
    return (
      <div data-testid="metadata-import-results-table">
        {importSelectedButton}
        <table className="admin-table-clean">
          <thead>
            <tr>
              <th scope="col">
                {selectAllCheckbox}
                <span className="admin-visually-hidden">Select</span>
              </th>
              <th scope="col">Poster</th>
              <th scope="col">Title</th>
              <th scope="col">Type</th>
              <th scope="col">Description</th>
              <th scope="col">Import</th>
            </tr>
          </thead>
          <tbody>
            {results.map((result) => {
              const key = resultKey(result);
              return (
                <tr key={key}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${result.title}`}
                      checked={selected.has(key)}
                      onChange={(e) => onToggle(result, e.target.checked)}
                    />
                  </td>
                  <td>
                    <PosterThumb result={result} size="sm" />
                  </td>
                  <td>
                    <strong>{result.title}</strong>
                    {result.year ? <span> ({result.year})</span> : null}
                    <div className="admin-muted-small">{result.externalId}</div>
                  </td>
                  <td>
                    <BadgeTag tone="neutral">{mediaTypeLabel(result.mediaType)}</BadgeTag>
                  </td>
                  <td>{result.synopsis ?? ""}</td>
                  <td>
                    <Button
                      variant="secondary"
                      loading={importingId === result.externalId}
                      onClick={() => onImportOne(result)}
                    >
                      Import
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  if (viewMode === "list") {
    return (
      <div data-testid="metadata-import-results-list">
        <div className="admin-row-actions">
          {selectAllCheckbox}
          <span>Select all</span>
          {importSelectedButton}
        </div>
        <ul className="admin-stack-md">
          {results.map((result) => {
            const key = resultKey(result);
            return (
              <li key={key} className="td-card admin-media-row">
                <input
                  type="checkbox"
                  aria-label={`Select ${result.title}`}
                  checked={selected.has(key)}
                  onChange={(e) => onToggle(result, e.target.checked)}
                />
                <PosterThumb result={result} size="lg" />
                <div>
                  <strong>{result.title}</strong>
                  {result.year ? <span> ({result.year})</span> : null}
                  <div className="admin-row-actions">
                    <BadgeTag tone="neutral">{mediaTypeLabel(result.mediaType)}</BadgeTag>
                    <span className="admin-muted-small">{result.externalId}</span>
                  </div>
                  {result.synopsis ? <p>{result.synopsis}</p> : null}
                </div>
                <Button
                  variant="secondary"
                  loading={importingId === result.externalId}
                  onClick={() => onImportOne(result)}
                >
                  Import
                </Button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div data-testid="metadata-import-results-cards">
      <div className="admin-row-actions">
        {selectAllCheckbox}
        <span>Select all</span>
        {importSelectedButton}
      </div>
      <div className="admin-import-cards">
        {results.map((result) => {
          const key = resultKey(result);
          const isSelected = selected.has(key);
          return (
            <article key={key} className={isSelected ? "td-card is-selected" : "td-card"}>
              <label className="admin-import-card-check">
                <input
                  type="checkbox"
                  aria-label={`Select ${result.title}`}
                  checked={isSelected}
                  onChange={(e) => onToggle(result, e.target.checked)}
                />
                <span className="admin-visually-hidden">Select {result.title}</span>
              </label>
              <PosterThumb result={result} size="lg" />
              <strong>{result.title}</strong>
              {result.year ? <span> ({result.year})</span> : null}
              <div>
                <BadgeTag tone="neutral">{mediaTypeLabel(result.mediaType)}</BadgeTag>
              </div>
              {result.synopsis ? <p className="admin-clamp-3">{result.synopsis}</p> : null}
              <Button
                variant="secondary"
                loading={importingId === result.externalId}
                onClick={() => onImportOne(result)}
              >
                Import
              </Button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function LibraryHint({ mediaType }: { mediaType: string }): JSX.Element {
  return <span className="admin-muted-small">→ {mediaLibraryForType(mediaType).label}</span>;
}
