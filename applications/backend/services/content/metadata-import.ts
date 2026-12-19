/**
 * TMDb / OMDb metadata import mapping (CR-031, TASK-093).
 *
 * Pure mapping helpers that translate upstream TMDb and OMDb payloads into
 * the normalized import DTOs the Content module consumes. No I/O happens
 * here — fetching is injected by the caller (see the API content module),
 * which keeps these functions trivially unit-testable and free of secrets:
 * API keys never appear in inputs, outputs, or error paths (DR-005).
 */

export type MetadataImportSource = "tmdb" | "omdb";

export type MetadataImportMediaType = "movie" | "series";

export interface MetadataImportSearchResult {
  source: MetadataImportSource;
  externalId: string;
  mediaType: MetadataImportMediaType;
  title: string;
  year?: number;
  synopsis?: string;
  posterUrl?: string;
}

export interface MetadataImportDraft {
  source: MetadataImportSource;
  externalId: string;
  imdbId?: string;
  type: "movie" | "series";
  slug: string;
  title: string;
  synopsis?: string;
  year?: number;
  maturityRating: string;
  runtimeMinutes?: number;
  genres: string[];
  castCrew: Array<{ name: string; role: string }>;
  posterUrl?: string;
  backdropUrl?: string;
  rating?: number;
}

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";
const FALLBACK_MATURITY = "pg13";

/** Deterministic slug for an imported title; falls back when nothing slug-safe remains. */
export function slugifyImportTitle(title: string): string {
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);
  return slug.length > 0 ? slug : "imported-title";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function asYear(value: unknown): number | undefined {
  const text = asString(value);
  if (!text) return undefined;
  const match = text.match(/\d{4}/);
  if (!match) return undefined;
  const year = Number(match[0]);
  return Number.isFinite(year) && year >= 1900 && year <= 2100 ? year : undefined;
}

function tmdbImage(path: unknown, size: "w500" | "w1280"): string | undefined {
  const value = asString(path);
  if (!value) return undefined;
  return `${TMDB_IMAGE_BASE}/${size}${value.startsWith("/") ? value : `/${value}`}`;
}

function normalizeMaturity(raw: string | undefined): string {
  if (!raw) return FALLBACK_MATURITY;
  const key = raw.trim().toLowerCase().replace(/[\s_]+/g, "-");
  switch (key) {
    case "g":
    case "tv-y":
    case "tv-g":
    case "all":
    case "approved":
      return "g";
    case "pg":
    case "tv-pg":
      return "pg";
    case "pg-13":
    case "pg13":
    case "tv-14":
    case "13+":
      return "pg13";
    case "r":
    case "16+":
      return "r";
    case "nc-17":
    case "tv-ma":
    case "18+":
    case "adult":
    case "x":
      return "adult";
    default:
      return FALLBACK_MATURITY;
  }
}

/** Maps a TMDb `/search/multi` payload into normalized import search results. */
export function mapTmdbSearchResults(payload: unknown): MetadataImportSearchResult[] {
  const root = asRecord(payload);
  const rawResults = Array.isArray(root.results) ? root.results : [];
  const results: MetadataImportSearchResult[] = [];
  for (const entry of rawResults) {
    const item = asRecord(entry);
    const mediaTypeRaw = asString(item.media_type);
    if (mediaTypeRaw !== "movie" && mediaTypeRaw !== "tv") continue;
    const id = item.id;
    if (typeof id !== "number" && typeof id !== "string") continue;
    const title = asString(item.title) ?? asString(item.name);
    if (!title) continue;
    const year = asYear(item.release_date) ?? asYear(item.first_air_date);
    const synopsis = asString(item.overview);
    const posterUrl = tmdbImage(item.poster_path, "w500");
    results.push({
      source: "tmdb",
      externalId: String(id),
      mediaType: mediaTypeRaw === "movie" ? "movie" : "series",
      title,
      ...(year !== undefined ? { year } : {}),
      ...(synopsis ? { synopsis } : {}),
      ...(posterUrl ? { posterUrl } : {}),
    });
  }
  return results;
}

interface TmdbGenre {
  name?: unknown;
}

function tmdbGenres(detail: Record<string, unknown>): string[] {
  const genres = Array.isArray(detail.genres) ? (detail.genres as TmdbGenre[]) : [];
  return genres
    .map((genre) => asString(genre?.name))
    .filter((name): name is string => Boolean(name));
}

function tmdbCastCrew(detail: Record<string, unknown>): Array<{ name: string; role: string }> {
  const credits = asRecord(detail.credits);
  const cast = Array.isArray(credits.cast) ? credits.cast : [];
  const crew = Array.isArray(credits.crew) ? credits.crew : [];
  const members: Array<{ name: string; role: string }> = [];
  for (const entry of cast) {
    const person = asRecord(entry);
    const name = asString(person.name);
    if (!name) continue;
    members.push({ name, role: asString(person.character) ?? "Cast" });
    if (members.length >= 20) break;
  }
  for (const entry of crew) {
    const person = asRecord(entry);
    if (asString(person.job) !== "Director") continue;
    const name = asString(person.name);
    if (!name) continue;
    members.push({ name, role: "Director" });
  }
  return members;
}

function tmdbMaturity(detail: Record<string, unknown>, mediaType: MetadataImportMediaType): string {
  if (mediaType === "series") {
    const ratings = asRecord(detail.content_ratings);
    const entries = Array.isArray(ratings.results) ? ratings.results : [];
    for (const entry of entries) {
      const item = asRecord(entry);
      if (asString(item.iso_3166_1) === "US") {
        const rating = asString(item.rating);
        if (rating) return normalizeMaturity(rating);
      }
    }
    return FALLBACK_MATURITY;
  }
  const releaseDates = asRecord(detail.release_dates);
  const entries = Array.isArray(releaseDates.results) ? releaseDates.results : [];
  for (const entry of entries) {
    const country = asRecord(entry);
    if (asString(country.iso_3166_1) !== "US") continue;
    const dates = Array.isArray(country.release_dates) ? country.release_dates : [];
    for (const dateEntry of dates) {
      const certification = asString(asRecord(dateEntry).certification);
      if (certification) return normalizeMaturity(certification);
    }
  }
  return FALLBACK_MATURITY;
}

/** Maps a TMDb movie/tv detail payload into a normalized import draft. */
export function mapTmdbDetailToImportDraft(
  payload: unknown,
  mediaType: MetadataImportMediaType,
): MetadataImportDraft {
  const detail = asRecord(payload);
  const id = detail.id;
  const externalId = typeof id === "number" || typeof id === "string" ? String(id) : "";
  const title = asString(detail.title) ?? asString(detail.name) ?? "Untitled";
  const synopsis = asString(detail.overview);
  const year = asYear(detail.release_date) ?? asYear(detail.first_air_date);
  const runtimeRaw = detail.runtime;
  const runtimeMinutes =
    typeof runtimeRaw === "number" && Number.isFinite(runtimeRaw) && runtimeRaw > 0
      ? Math.round(runtimeRaw)
      : undefined;
  const externalIds = asRecord(detail.external_ids);
  const imdbId = asString(externalIds.imdb_id);
  const voteAverage = detail.vote_average;
  const rating =
    typeof voteAverage === "number" && Number.isFinite(voteAverage) ? voteAverage : undefined;
  const posterUrl = tmdbImage(detail.poster_path, "w500");
  const backdropUrl = tmdbImage(detail.backdrop_path, "w1280");

  return {
    source: "tmdb",
    externalId,
    ...(imdbId ? { imdbId } : {}),
    type: mediaType === "movie" ? "movie" : "series",
    slug: slugifyImportTitle(title),
    title,
    ...(synopsis ? { synopsis } : {}),
    ...(year !== undefined ? { year } : {}),
    maturityRating: tmdbMaturity(detail, mediaType),
    ...(runtimeMinutes !== undefined ? { runtimeMinutes } : {}),
    genres: tmdbGenres(detail),
    castCrew: tmdbCastCrew(detail),
    ...(posterUrl ? { posterUrl } : {}),
    ...(backdropUrl ? { backdropUrl } : {}),
    ...(rating !== undefined ? { rating } : {}),
  };
}

function omdbClean(value: unknown): string | undefined {
  const text = asString(value);
  if (!text || text === "N/A") return undefined;
  return text;
}

/** Maps an OMDb search payload (`?s=`) into normalized import search results. */
export function mapOmdbSearchResults(payload: unknown): MetadataImportSearchResult[] {
  const root = asRecord(payload);
  if (root.Response === "False") return [];
  const entries = Array.isArray(root.Search) ? root.Search : [];
  const results: MetadataImportSearchResult[] = [];
  for (const entry of entries) {
    const item = asRecord(entry);
    const title = omdbClean(item.Title);
    const externalId = omdbClean(item.imdbID);
    if (!title || !externalId) continue;
    const rawType = omdbClean(item.Type);
    const mediaType: MetadataImportMediaType = rawType === "series" ? "series" : "movie";
    const year = asYear(item.Year);
    const posterUrl = omdbClean(item.Poster);
    results.push({
      source: "omdb",
      externalId,
      mediaType,
      title,
      ...(year !== undefined ? { year } : {}),
      ...(posterUrl ? { posterUrl } : {}),
    });
  }
  return results;
}

function omdbList(value: unknown): string[] {
  const text = omdbClean(value);
  if (!text) return [];
  return text
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/** Maps an OMDb detail payload (`?i=` / `?t=`) into a normalized import draft. */
export function mapOmdbDetailToImportDraft(payload: unknown): MetadataImportDraft {
  const detail = asRecord(payload);
  const title = omdbClean(detail.Title) ?? "Untitled";
  const externalId = omdbClean(detail.imdbID) ?? "";
  const rawType = omdbClean(detail.Type);
  const type: "movie" | "series" = rawType === "series" ? "series" : "movie";
  const synopsis = omdbClean(detail.Plot);
  const year = asYear(detail.Year);
  const runtimeText = omdbClean(detail.Runtime);
  const runtimeMatch = runtimeText?.match(/(\d+)/);
  const runtimeMinutes = runtimeMatch ? Number(runtimeMatch[1]) : undefined;
  const ratingText = omdbClean(detail.imdbRating);
  const ratingValue = ratingText ? Number(ratingText) : Number.NaN;
  const posterUrl = omdbClean(detail.Poster);

  const castCrew: Array<{ name: string; role: string }> = [];
  for (const name of omdbList(detail.Actors)) {
    castCrew.push({ name, role: "Cast" });
  }
  for (const name of omdbList(detail.Director)) {
    castCrew.push({ name, role: "Director" });
  }

  return {
    source: "omdb",
    externalId,
    ...(externalId ? { imdbId: externalId } : {}),
    type,
    slug: slugifyImportTitle(title),
    title,
    ...(synopsis ? { synopsis } : {}),
    ...(year !== undefined ? { year } : {}),
    maturityRating: normalizeMaturity(omdbClean(detail.Rated)),
    ...(runtimeMinutes !== undefined && Number.isFinite(runtimeMinutes)
      ? { runtimeMinutes }
      : {}),
    genres: omdbList(detail.Genre),
    castCrew,
    ...(posterUrl ? { posterUrl } : {}),
    ...(Number.isFinite(ratingValue) ? { rating: ratingValue } : {}),
  };
}
