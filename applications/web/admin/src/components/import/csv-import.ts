import { TITLE_TYPES } from "@/lib/content-helpers";

export interface CsvRow {
  slug: string;
  type: string;
  title: string;
  maturityRating: string;
  synopsis?: string | undefined;
  genres?: string[] | undefined;
  // TMDb-aligned metadata (mirrors TitleMetadataDto / TitleWriteSchema).
  year?: number | undefined;
  runtimeMinutes?: number | undefined;
  rating?: number | undefined;
  voteCount?: number | undefined;
  tmdbId?: string | undefined;
  imdbId?: string | undefined;
  tagline?: string | undefined;
  originalTitle?: string | undefined;
  originalLanguage?: string | undefined;
  releaseStatus?: string | undefined;
  releaseDate?: string | undefined;
  lastAirDate?: string | undefined;
  posterUrl?: string | undefined;
  backdropUrl?: string | undefined;
  homepage?: string | undefined;
  budget?: number | undefined;
  revenue?: number | undefined;
  popularity?: number | undefined;
  originCountries?: string[] | undefined;
  languages?: string[] | undefined;
  productionCompanies?: string[] | undefined;
  productionCountries?: string[] | undefined;
  spokenLanguages?: string[] | undefined;
  collectionName?: string | undefined;
  numberOfSeasons?: number | undefined;
  numberOfEpisodes?: number | undefined;
  inProduction?: boolean | undefined;
  networks?: string[] | undefined;
  castCrew?: Array<{ name: string; role: string }> | undefined;
  streamUrl?: string | undefined;
  channelNumber?: string | undefined;
}

/** Parse the whole CSV text into records, respecting quoted cells that may
 *  span multiple lines and contain commas/newlines. */
export function parseCsvRecords(raw: string): string[][] {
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

/** Optional CSV column spec mirroring TitleMetadataDto fields. `;`-separated
 *  cells become arrays; numeric cells are parsed; bad values surface as
 *  preview errors instead of silent drops. */
export const CSV_OPTIONAL_COLUMNS = [
  "synopsis", "genres", "year", "runtimeMinutes", "rating", "voteCount",
  "tmdbId", "imdbId", "tagline", "originalTitle", "originalLanguage",
  "releaseStatus", "releaseDate", "lastAirDate", "posterUrl", "backdropUrl",
  "homepage", "budget", "revenue", "popularity", "originCountries",
  "languages", "productionCompanies", "productionCountries", "spokenLanguages",
  "collectionName", "numberOfSeasons", "numberOfEpisodes", "inProduction",
  "networks", "castCrew", "streamUrl", "channelNumber",
] as const;

const CSV_NUMERIC_COLUMNS = new Set([
  "year", "runtimeMinutes", "rating", "voteCount", "budget", "revenue",
  "popularity", "numberOfSeasons", "numberOfEpisodes",
]);

const CSV_LIST_COLUMNS = new Set([
  "genres", "originCountries", "languages", "productionCompanies",
  "productionCountries", "spokenLanguages", "networks",
]);

function csvCell(cells: string[], header: string[], name: string): string {
  const idx = header.indexOf(name.toLowerCase());
  return idx >= 0 ? (cells[idx] ?? "").trim() : "";
}

function setCsvField(row: CsvRow, column: string, value: unknown): void {
  (row as unknown as Record<string, unknown>)[column] = value;
}

export function parseCsvText(
  raw: string,
  allowedTypes?: readonly string[],
  defaultType?: string,
): { rows: CsvRow[]; errors: string[] } {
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
    const type = (typeIdx >= 0 ? cells[typeIdx] : "") || defaultType || "movie";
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
    if (allowedTypes && !allowedTypes.includes(type)) {
      errors.push(
        `Row ${rowNumber}: type "${type}" is outside this library (allowed: ${allowedTypes.join(", ")}).`,
      );
      return;
    }
    const row: CsvRow = { slug, type, title, maturityRating };
    let invalid = false;
    for (const column of CSV_OPTIONAL_COLUMNS) {
      const rawValue = csvCell(cells, header, column);
      if (!rawValue) continue;
      if (CSV_NUMERIC_COLUMNS.has(column)) {
        const parsed = Number(rawValue);
        if (!Number.isFinite(parsed)) {
          errors.push(`Row ${rowNumber}: ${column} must be a number (got "${rawValue}").`);
          invalid = true;
        } else {
          setCsvField(row, column, parsed);
        }
      } else if (CSV_LIST_COLUMNS.has(column)) {
        // List cells use ";" so the cell itself stays one column.
        setCsvField(
          row,
          column,
          rawValue
            .split(";")
            .map((part) => part.trim())
            .filter(Boolean),
        );
      } else if (column === "inProduction") {
        if (/^(true|1|yes)$/i.test(rawValue)) row.inProduction = true;
        else if (/^(false|0|no)$/i.test(rawValue)) row.inProduction = false;
        else {
          errors.push(`Row ${rowNumber}: inProduction must be true/false.`);
          invalid = true;
        }
      } else if (column === "castCrew") {
        // "Name:Role;Name2:Role2" — mirrors the server castCrew item shape.
        const members = rawValue
          .split(";")
          .map((part) => part.trim())
          .filter(Boolean)
          .map((part) => {
            const sep = part.lastIndexOf(":");
            return sep > 0
              ? { name: part.slice(0, sep).trim(), role: part.slice(sep + 1).trim() || "Cast" }
              : { name: part, role: "Cast" };
          })
          .filter((member) => member.name.length > 0);
        if (members.length > 0) row.castCrew = members;
      } else {
        setCsvField(row, column, rawValue);
      }
    }
    if (!invalid) rows.push(row);
  });
  return { rows, errors };
}
