import type {
  MetadataImportSearchResultDto,
  MetadataImportSource,
  TitleType,
} from "@tongdontv/react-shared-models";

export const PREP_MATURITY_RATINGS = [
  "g",
  "pg",
  "pg13",
  "r",
  "nc17",
  "tv_g",
  "tv_pg",
  "tv14",
  "tvma",
  "nr",
] as const;

export type PrepSource = MetadataImportSource | "manual";

export interface PrepItem {
  /** Stable client-side key for React rendering & selection. */
  key: string;
  source: PrepSource;
  externalId?: string;
  type: TitleType;
  title: string;
  slug: string;
  maturityRating: string;
  year?: number;
  synopsis?: string;
  posterUrl?: string;
  tmdbId?: string;
  imdbId?: string;
  genres: string[];
  categoryId?: string | null;
  tagIds: string[];
  collectionIds: string[];
  collectionName?: string;
}

export interface PrepValidation {
  valid: boolean;
  errors: string[];
  duplicateSlug: boolean;
}

/** Convert any title into a URL-safe kebab-case slug. */
export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "untitled";
}

/** Build a staged PrepItem from a TMDb or OMDb search hit. */
export function fromSearchResult(
  result: MetadataImportSearchResultDto,
  existingSlugs: Set<string>,
): PrepItem {
  const type: TitleType = result.mediaType === "series" ? "series" : "movie";
  const baseSlug = slugifyTitle(
    result.year ? `${result.title}-${result.year}` : result.title,
  );
  const slug = deduplicateSlug(baseSlug, existingSlugs);
  existingSlugs.add(slug);

  return {
    key: `${result.source}:${result.externalId}`,
    source: result.source,
    externalId: result.externalId,
    type,
    title: result.title,
    slug,
    maturityRating: type === "series" ? "tv14" : "pg13",
    ...(result.year !== undefined ? { year: result.year } : {}),
    ...(result.synopsis ? { synopsis: result.synopsis } : {}),
    ...(result.posterUrl ? { posterUrl: result.posterUrl } : {}),
    ...(result.source === "tmdb" ? { tmdbId: result.externalId } : {}),
    ...(result.source === "omdb" ? { imdbId: result.externalId } : {}),
    genres: [],
    categoryId: null,
    tagIds: [],
    collectionIds: [],
  };
}

/** Create a manual staged item (e.g., from quick-paste or "+ Add Blank Row"). */
export function createManualPrepItem(
  title: string,
  type: TitleType,
  existingSlugs: Set<string>,
): PrepItem {
  const trimmed = title.trim() || "Untitled";
  const slug = deduplicateSlug(slugifyTitle(trimmed), existingSlugs);
  existingSlugs.add(slug);
  return {
    key: `manual:${slug}:${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    source: "manual",
    type,
    title: trimmed,
    slug,
    maturityRating: type === "series" ? "tv14" : "pg13",
    genres: [],
    categoryId: null,
    tagIds: [],
    collectionIds: [],
  };
}

export function deduplicateSlug(base: string, taken: Set<string>): string {
  const clean = slugifyTitle(base);
  if (!taken.has(clean)) return clean;
  let n = 2;
  while (taken.has(`${clean}-${n}`)) n += 1;
  return `${clean}-${n}`;
}

/** Validate every staged item and detect duplicate slugs within the queue. */
export function validatePrepItems(
  items: readonly PrepItem[],
): Map<string, PrepValidation> {
  const slugCounts = new Map<string, number>();
  for (const item of items) {
    const s = item.slug.trim().toLowerCase();
    if (s) slugCounts.set(s, (slugCounts.get(s) ?? 0) + 1);
  }

  const map = new Map<string, PrepValidation>();
  for (const item of items) {
    const errors: string[] = [];
    const s = item.slug.trim().toLowerCase();
    const duplicateSlug = Boolean(s && (slugCounts.get(s) ?? 0) > 1);
    if (!item.title.trim()) errors.push("Title is required");
    if (!s) errors.push("Slug is required");
    else if (!/^[a-z0-9-]+$/.test(s)) errors.push("Slug must be lowercase alphanumeric/hyphens");
    if (duplicateSlug) errors.push("Duplicate slug in queue");
    if (!item.maturityRating.trim()) errors.push("Maturity rating is required");
    map.set(item.key, {
      valid: errors.length === 0,
      errors,
      duplicateSlug,
    });
  }
  return map;
}

export interface PrepImportRow {
  slug: string;
  type: TitleType;
  title: string;
  maturityRating: string;
  synopsis?: string | null;
  genres?: string[];
  year?: number;
  tmdbId?: string;
  imdbId?: string;
  posterUrl?: string;
  collectionName?: string;
  categoryId?: string;
  tagIds?: string[];
  collectionIds?: string[];
}

/** Convert staged items into payloads accepted by `POST /api/v1/admin/titles/import/csv`. */
export function buildImportPayloadRows(
  items: readonly PrepItem[],
  resolvedCollectionIdsByItem?: ReadonlyMap<string, string[]>,
): PrepImportRow[] {
  return items.map((item) => {
    const collectionIds =
      resolvedCollectionIdsByItem?.get(item.key) ?? item.collectionIds;
    return {
      slug: item.slug.trim().toLowerCase(),
      type: item.type,
      title: item.title.trim(),
      maturityRating: item.maturityRating.trim(),
      synopsis: item.synopsis?.trim() || null,
      genres: item.genres,
      ...(item.year !== undefined ? { year: item.year } : {}),
      ...(item.tmdbId ? { tmdbId: item.tmdbId } : {}),
      ...(item.imdbId ? { imdbId: item.imdbId } : {}),
      ...(item.posterUrl ? { posterUrl: item.posterUrl } : {}),
      ...(item.collectionName?.trim()
        ? { collectionName: item.collectionName.trim() }
        : {}),
      ...(item.categoryId ? { categoryId: item.categoryId } : {}),
      ...(item.tagIds.length > 0 ? { tagIds: item.tagIds } : {}),
      ...(collectionIds.length > 0 ? { collectionIds } : {}),
    };
  });
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Export staged items as a TongdonTV-compatible CSV matching `CsvRow`. */
export function toCsvString(
  items: readonly PrepItem[],
  collectionNameById?: ReadonlyMap<string, string>,
): string {
  const headers = [
    "slug",
    "type",
    "title",
    "maturityRating",
    "synopsis",
    "genres",
    "year",
    "tmdbId",
    "imdbId",
    "posterUrl",
    "collectionName",
  ];
  const lines = [headers.join(",")];
  for (const item of items) {
    const resolvedCollectionName =
      item.collectionName?.trim() ||
      (item.collectionIds.length > 0
        ? collectionNameById?.get(item.collectionIds[0]!) ?? ""
        : "");
    const row = [
      item.slug.trim().toLowerCase(),
      item.type,
      item.title.trim(),
      item.maturityRating.trim(),
      item.synopsis?.trim() ?? "",
      item.genres.join(";"),
      item.year !== undefined ? String(item.year) : "",
      item.tmdbId ?? "",
      item.imdbId ?? "",
      item.posterUrl ?? "",
      resolvedCollectionName,
    ].map(escapeCsvCell);
    lines.push(row.join(","));
  }
  return lines.join("\n");
}

export function toJsonString(items: readonly PrepItem[]): string {
  return JSON.stringify(buildImportPayloadRows(items), null, 2);
}
