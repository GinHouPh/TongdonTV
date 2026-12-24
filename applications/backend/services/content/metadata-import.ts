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

export interface MetadataImportEpisodeDraft {
  externalId: string;
  episodeNumber: number;
  title: string;
  slug: string;
  synopsis?: string;
  releaseDate?: string;
  runtimeMinutes?: number;
  rating?: number;
  voteCount?: number;
  posterUrl?: string;
  thumbnailUrl?: string;
}

export interface MetadataImportSeasonDraft {
  externalId: string;
  seasonNumber: number;
  title: string;
  slug: string;
  synopsis?: string;
  releaseDate?: string;
  posterUrl?: string;
  numberOfEpisodes?: number;
  episodes: MetadataImportEpisodeDraft[];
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
  // ---- TMDb-aligned descriptive metadata (camelCased TMDb detail fields) ----
  releaseDate?: string;
  lastAirDate?: string;
  voteCount?: number;
  tmdbId?: string;
  tagline?: string;
  originalTitle?: string;
  originalLanguage?: string;
  releaseStatus?: string;
  homepage?: string;
  budget?: number;
  revenue?: number;
  popularity?: number;
  originCountries?: string[];
  languages?: string[];
  productionCompanies?: string[];
  productionCountries?: string[];
  spokenLanguages?: string[];
  collectionName?: string;
  numberOfSeasons?: number;
  numberOfEpisodes?: number;
  inProduction?: boolean;
  networks?: string[];
  seasons?: MetadataImportSeasonDraft[];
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

function asDateOnly(value: unknown): string | undefined {
  const text = asString(value);
  if (!text || !/^\d{4}-\d{2}-\d{2}/.test(text)) return undefined;
  return text.slice(0, 10);
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function asPositiveInt(value: unknown): number | undefined {
  const num = asFiniteNumber(value);
  return num !== undefined && num > 0 ? Math.round(num) : undefined;
}

/** Extracts a named string field from each object in an array payload. */
function tmdbNamedList(source: unknown, field: string): string[] {
  if (!Array.isArray(source)) return [];
  const names: string[] = [];
  for (const entry of source) {
    const name = asString(asRecord(entry)[field]);
    if (name) names.push(name);
  }
  return names;
}

/** Extracts plain string entries (TMDb `origin_country`, `languages`). */
function tmdbStringList(source: unknown): string[] {
  if (!Array.isArray(source)) return [];
  return source
    .map((entry) => asString(entry))
    .filter((entry): entry is string => Boolean(entry));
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

/**
 * Maps a TMDb search payload into normalized import search results.
 * `/search/multi` items carry `media_type`; the per-type endpoints
 * (`/search/movie`, `/search/tv`) do not — pass `forcedMediaType` for those.
 */
export function mapTmdbSearchResults(
  payload: unknown,
  forcedMediaType?: MetadataImportMediaType,
): MetadataImportSearchResult[] {
  const root = asRecord(payload);
  const rawResults = Array.isArray(root.results) ? root.results : [];
  const results: MetadataImportSearchResult[] = [];
  for (const entry of rawResults) {
    const item = asRecord(entry);
    const mediaTypeRaw = forcedMediaType
      ? forcedMediaType === "movie"
        ? "movie"
        : "tv"
      : asString(item.media_type);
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
  const seen = new Set<string>();
  const push = (name: string, role: string) => {
    const key = `${name.toLowerCase()}|${role.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    members.push({ name, role });
  };
  for (const entry of cast) {
    const person = asRecord(entry);
    const name = asString(person.name);
    if (!name) continue;
    push(name, asString(person.character) ?? "Cast");
    if (members.length >= 20) break;
  }
  for (const entry of crew) {
    const person = asRecord(entry);
    if (asString(person.job) !== "Director") continue;
    const name = asString(person.name);
    if (!name) continue;
    push(name, "Director");
  }
  // TV detail carries creators directly (`created_by`); they are the
  // equivalent of directors for series and were previously dropped.
  const createdBy = Array.isArray(detail.created_by) ? detail.created_by : [];
  for (const entry of createdBy) {
    const person = asRecord(entry);
    const name = asString(person.name);
    if (!name) continue;
    push(name, "Creator");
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

/**
 * Maps a TMDb movie/tv detail payload into a normalized import draft.
 * Field coverage follows the reference detail schemas
 * (movie-details / tv-series-details): every top-level field that describes
 * the work is mapped; nested episode/season listings are summarized into
 * counts (the full season/episode tree belongs to separate import passes).
 */
export function mapTmdbDetailToImportDraft(
  payload: unknown,
  mediaType: MetadataImportMediaType,
): MetadataImportDraft {
  const detail = asRecord(payload);
  const id = detail.id;
  const externalId = typeof id === "number" || typeof id === "string" ? String(id) : "";
  const isMovie = mediaType === "movie";
  const title = asString(detail.title) ?? asString(detail.name) ?? "Untitled";
  const synopsis = asString(detail.overview);
  const year = asYear(detail.release_date) ?? asYear(detail.first_air_date);
  // Movie: scalar `runtime`. TV: `episode_run_time` array — first entry is
  // the representative episode length (previously ignored entirely).
  const episodeRunTime = Array.isArray(detail.episode_run_time)
    ? detail.episode_run_time.map((entry) => asPositiveInt(entry)).find(Boolean)
    : undefined;
  const runtimeMinutes = asPositiveInt(detail.runtime) ?? episodeRunTime;
  const externalIds = asRecord(detail.external_ids);
  // Movie detail carries `imdb_id` at top level; TV only via external_ids.
  const imdbId = asString(detail.imdb_id) ?? asString(externalIds.imdb_id);
  const rating = asFiniteNumber(detail.vote_average);
  const voteCount = asPositiveInt(detail.vote_count);
  const posterUrl = tmdbImage(detail.poster_path, "w500");
  const backdropUrl = tmdbImage(detail.backdrop_path, "w1280");

  const budget = isMovie ? asPositiveInt(detail.budget) : undefined;
  const revenue = isMovie ? asPositiveInt(detail.revenue) : undefined;
  const collection = asRecord(detail.belongs_to_collection);
  const collectionName = isMovie ? asString(collection.name) : undefined;

  const originCountries = tmdbStringList(detail.origin_country);
  const languages = isMovie ? [] : tmdbStringList(detail.languages);
  const productionCompanies = tmdbNamedList(detail.production_companies, "name");
  const productionCountries = tmdbNamedList(detail.production_countries, "name");
  const spokenLanguages = tmdbNamedList(detail.spoken_languages, "english_name");
  const networks = isMovie ? [] : tmdbNamedList(detail.networks, "name");

  return {
    source: "tmdb",
    externalId,
    ...(externalId ? { tmdbId: externalId } : {}),
    ...(imdbId ? { imdbId } : {}),
    type: isMovie ? "movie" : "series",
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
    ...(voteCount !== undefined ? { voteCount } : {}),
    ...spreadString("releaseDate", isMovie ? detail.release_date : detail.first_air_date),
    ...spreadString("lastAirDate", detail.last_air_date),
    ...spreadString("tagline", detail.tagline),
    ...spreadString(
      "originalTitle",
      isMovie ? detail.original_title : detail.original_name,
    ),
    ...spreadString("originalLanguage", detail.original_language),
    ...spreadString("releaseStatus", detail.status),
    ...spreadString("homepage", detail.homepage),
    ...(budget !== undefined ? { budget } : {}),
    ...(revenue !== undefined ? { revenue } : {}),
    ...spreadNumber("popularity", detail.popularity),
    ...(originCountries.length > 0 ? { originCountries } : {}),
    ...(languages.length > 0 ? { languages } : {}),
    ...(productionCompanies.length > 0 ? { productionCompanies } : {}),
    ...(productionCountries.length > 0 ? { productionCountries } : {}),
    ...(spokenLanguages.length > 0 ? { spokenLanguages } : {}),
    ...(collectionName ? { collectionName } : {}),
    ...spreadNumber("numberOfSeasons", detail.number_of_seasons),
    ...spreadNumber("numberOfEpisodes", detail.number_of_episodes),
    ...(typeof detail.in_production === "boolean" ? { inProduction: detail.in_production } : {}),
    ...(networks.length > 0 ? { networks } : {}),
  };
}

function spreadString(key: string, value: unknown): Record<string, string> {
  const dateOnly = asDateOnly(value);
  const text = dateOnly ?? asString(value);
  return text ? { [key]: text } : {};
}

function spreadNumber(key: string, value: unknown): Record<string, number> {
  const num = asFiniteNumber(value);
  return num !== undefined ? { [key]: num } : {};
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
  // OMDb-only extras that align with the shared metadata model.
  const votesText = omdbClean(detail.imdbVotes)?.replace(/[^0-9]/g, "");
  const voteCount = votesText ? Number(votesText) : Number.NaN;
  const boxOfficeText = omdbClean(detail.BoxOffice)?.replace(/[^0-9]/g, "");
  const revenue = boxOfficeText ? Number(boxOfficeText) : Number.NaN;
  const seasonsValue = Number(omdbClean(detail.totalSeasons));
  const released = asDateOnly(omdbClean(detail.Released)) ?? omdbClean(detail.Released);

  const castCrew: Array<{ name: string; role: string }> = [];
  for (const name of omdbList(detail.Actors)) {
    castCrew.push({ name, role: "Cast" });
  }
  for (const name of omdbList(detail.Director)) {
    castCrew.push({ name, role: "Director" });
  }
  for (const name of omdbList(detail.Writer)) {
    castCrew.push({ name, role: "Writer" });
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
    ...(Number.isFinite(voteCount) && voteCount > 0 ? { voteCount } : {}),
    ...(Number.isFinite(revenue) && revenue > 0 ? { revenue } : {}),
    ...(Number.isFinite(seasonsValue) && seasonsValue > 0
      ? { numberOfSeasons: seasonsValue }
      : {}),
    ...(released ? { releaseDate: released } : {}),
    ...spreadString("originalLanguage", omdbClean(detail.Language)),
    ...spreadString("homepage", omdbClean(detail.Website)),
  };
}

/** Maps a TMDb `/tv/{id}/season/{n}` payload into a normalized season + episodes draft (CR-047). */
export function mapTmdbSeasonDetailToDraft(
  payload: unknown,
  seriesSlug: string,
  seriesTitle: string,
): MetadataImportSeasonDraft {
  const detail = asRecord(payload);
  const seasonNumber = asPositiveInt(detail.season_number) ?? (detail.season_number === 0 ? 0 : 1);
  const rawName = asString(detail.name) ?? `Season ${seasonNumber}`;
  const title = rawName.toLowerCase().includes("season") || seasonNumber === 0
    ? `${seriesTitle} — ${rawName}`
    : `${seriesTitle} — Season ${seasonNumber}`;
  const id = detail.id;
  const externalId = typeof id === "number" || typeof id === "string" ? String(id) : `s${seasonNumber}`;
  const synopsis = asString(detail.overview);
  const releaseDate = asDateOnly(detail.air_date);
  const posterUrl = tmdbImage(detail.poster_path, "w500");

  const rawEpisodes = Array.isArray(detail.episodes) ? detail.episodes : [];
  const episodes: MetadataImportEpisodeDraft[] = [];
  for (const entry of rawEpisodes) {
    const ep = asRecord(entry);
    const epNum = asPositiveInt(ep.episode_number) ?? (ep.episode_number === 0 ? 0 : episodes.length + 1);
    const epTitle = asString(ep.name) ?? `Episode ${epNum}`;
    const epId = ep.id;
    const epExternalId =
      typeof epId === "number" || typeof epId === "string"
        ? String(epId)
        : `${externalId}-e${epNum}`;
    const epSynopsis = asString(ep.overview);
    const epDate = asDateOnly(ep.air_date);
    const epRuntime = asPositiveInt(ep.runtime);
    const epRating = asFiniteNumber(ep.vote_average);
    const epVotes = asPositiveInt(ep.vote_count);
    const stillUrl = tmdbImage(ep.still_path, "w500");

    episodes.push({
      externalId: epExternalId,
      episodeNumber: epNum,
      title: epTitle,
      slug: slugifyImportTitle(`${seriesSlug}-s${seasonNumber}-e${epNum}-${epTitle}`),
      ...(epSynopsis ? { synopsis: epSynopsis } : {}),
      ...(epDate ? { releaseDate: epDate } : {}),
      ...(epRuntime !== undefined ? { runtimeMinutes: epRuntime } : {}),
      ...(epRating !== undefined ? { rating: epRating } : {}),
      ...(epVotes !== undefined ? { voteCount: epVotes } : {}),
      ...(stillUrl ? { posterUrl: stillUrl, thumbnailUrl: stillUrl } : {}),
    });
  }

  return {
    externalId,
    seasonNumber,
    title,
    slug: slugifyImportTitle(`${seriesSlug}-season-${seasonNumber}`),
    ...(synopsis ? { synopsis } : {}),
    ...(releaseDate ? { releaseDate } : {}),
    ...(posterUrl ? { posterUrl } : {}),
    numberOfEpisodes: episodes.length,
    episodes,
  };
}

/** Maps an OMDb `?i={imdbId}&Season={n}` payload into a normalized season + episodes draft (CR-047). */
export function mapOmdbSeasonDetailToDraft(
  payload: unknown,
  seriesSlug: string,
  seriesTitle: string,
  fallbackSeasonNumber: number,
): MetadataImportSeasonDraft {
  const detail = asRecord(payload);
  const seasonNumber = asPositiveInt(detail.Season) ?? fallbackSeasonNumber;
  const rawEpisodes = Array.isArray(detail.Episodes) ? detail.Episodes : [];
  const episodes: MetadataImportEpisodeDraft[] = [];
  for (const entry of rawEpisodes) {
    const ep = asRecord(entry);
    const epNum = asPositiveInt(ep.Episode) ?? episodes.length + 1;
    const epTitle = omdbClean(ep.Title) ?? `Episode ${epNum}`;
    const epExternalId = omdbClean(ep.imdbID) ?? `s${seasonNumber}-e${epNum}`;
    const epDate = asDateOnly(omdbClean(ep.Released));
    const ratingVal = Number(omdbClean(ep.imdbRating));
    episodes.push({
      externalId: epExternalId,
      episodeNumber: epNum,
      title: epTitle,
      slug: slugifyImportTitle(`${seriesSlug}-s${seasonNumber}-e${epNum}-${epTitle}`),
      ...(epDate ? { releaseDate: epDate } : {}),
      ...(Number.isFinite(ratingVal) ? { rating: ratingVal } : {}),
    });
  }
  return {
    externalId: `omdb-s${seasonNumber}`,
    seasonNumber,
    title: `${seriesTitle} — Season ${seasonNumber}`,
    slug: slugifyImportTitle(`${seriesSlug}-season-${seasonNumber}`),
    numberOfEpisodes: episodes.length,
    episodes,
  };
}
