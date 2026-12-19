import type {
  MetadataImportMediaType,
  MetadataImportSource,
} from "@tongdontv/react-shared-models";
import { parseCsvRecords } from "./csv-import";

/** Parse bulk-id input: one token per line or comma-separated; TMDb tokens
 *  may carry a `movie:`/`tv:` prefix hint. Returns deduped items + errors. */
export function parseBulkIds(
  source: MetadataImportSource,
  raw: string,
): {
  items: Array<{ externalId: string; mediaType?: MetadataImportMediaType }>;
  errors: string[];
} {
  const errors: string[] = [];
  const items: Array<{ externalId: string; mediaType?: MetadataImportMediaType }> = [];
  const tokens = raw.split(/[\n,;]+/).map((t) => t.trim()).filter(Boolean);
  for (const token of tokens) {
    let externalId = token;
    let mediaType: MetadataImportMediaType | undefined;
    if (source === "tmdb") {
      const hinted = token.match(/^(movie|tv|series)[:/]\s*(\d+)$/i);
      if (hinted) {
        mediaType = hinted[1]!.toLowerCase() === "movie" ? "movie" : "series";
        externalId = hinted[2]!;
      } else if (!/^\d+$/.test(token)) {
        errors.push(`"${token}" is not a numeric TMDb id (use e.g. 603 or movie:603 / tv:1399).`);
        continue;
      }
    } else if (!/^tt\d{7,8}$/.test(token)) {
      errors.push(`"${token}" is not an IMDb id (use e.g. tt0133093).`);
      continue;
    }
    // Dedupe on the external id alone: a bare id and its `movie:` hinted
    // twin are the same import (an id is only ever one media type).
    const bare = items.find((item) => item.externalId === externalId);
    if (bare) {
      if (bare.mediaType === undefined && mediaType !== undefined) {
        bare.mediaType = mediaType;
      }
      continue;
    }
    items.push(mediaType ? { externalId, mediaType } : { externalId });
  }
  if (items.length > 100) {
    errors.push(`Bulk import is capped at 100 ids per run (got ${items.length}).`);
  }
  return { items, errors };
}

/** Extract ids from an uploaded CSV: first column, or externalId/mediaType headers. */
export function parseBulkIdsCsv(source: MetadataImportSource, raw: string): string {
  const records = parseCsvRecords(raw);
  if (records.length === 0) return raw;
  const header = records[0]!.map((h) => h.toLowerCase().trim());
  const idIdx = header.indexOf("externalid");
  const typeIdx = header.indexOf("mediatype");
  const data = idIdx >= 0 ? records.slice(1) : records;
  return data
    .map((cells) => {
      const id = (idIdx >= 0 ? cells[idIdx] : cells[0]) ?? "";
      const hint = typeIdx >= 0 ? (cells[typeIdx] ?? "").trim() : "";
      if (source === "tmdb" && hint) {
        const normalized = hint.toLowerCase() === "movie" ? "movie" : "tv";
        return `${normalized}:${id}`;
      }
      return id;
    })
    .filter(Boolean)
    .join("\n");
}
