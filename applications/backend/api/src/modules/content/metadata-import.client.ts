import {
  mapOmdbDetailToImportDraft,
  mapOmdbSearchResults,
  mapOmdbSeasonDetailToDraft,
  mapTmdbDetailToImportDraft,
  mapTmdbSearchResults,
  mapTmdbSeasonDetailToDraft,
  type MetadataImportDraft,
  type MetadataImportMediaType,
  type MetadataImportSearchResult,
  type MetadataImportSeasonDraft,
  type MetadataImportSource,
} from "@tongdontv/services/content";
import { AppError } from "../../core/errors.js";

/**
 * Server-side client for the TMDb and OMDb metadata APIs (CR-031, TASK-093).
 *
 * API keys are resolved by the caller (env first, then the encrypted
 * provider-config store) and are only ever placed in the outbound upstream
 * request — never in return values, logs, or error bodies (DR-005).
 */

export type MetadataImportFetch = typeof fetch;

export interface MetadataImportClientOptions {
  fetchImpl?: MetadataImportFetch;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 8000;
const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const OMDB_BASE_URL = "https://www.omdbapi.com/";

/**
 * Transient upstream failures (network resets, timeouts, TMDb 429 rate
 * limiting, 5xx) previously surfaced immediately as "provider unavailable".
 * Retry a couple of times with short backoff so a single blip doesn't fail
 * a TV import (which fans out to one request per season).
 */
const MAX_ATTEMPTS = 4;
const RETRY_BASE_DELAY_MS = 250;
const MAX_RETRY_DELAY_MS = 2000;
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelayMs(response: Response | undefined, attempt: number): number {
  const retryAfter = response?.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
    }
  }
  return Math.min(RETRY_BASE_DELAY_MS * attempt, MAX_RETRY_DELAY_MS);
}

function providerUnavailable(source: MetadataImportSource): AppError {
  return new AppError(
    503,
    "ERR_PROVIDER_UNAVAILABLE",
    source === "tmdb"
      ? "TMDb metadata provider unavailable"
      : "OMDb metadata provider unavailable",
  );
}

/** TMDb v4 read-access tokens are JWTs (`header.payload.signature`). */
export function isTmdbV4Token(key: string): boolean {
  return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key.trim());
}

function notFound(source: MetadataImportSource): AppError {
  return new AppError(
    404,
    "ERR_NOT_FOUND",
    source === "tmdb" ? "TMDb title not found" : "OMDb title not found",
  );
}

export class MetadataImportClient {
  private readonly fetchImpl: MetadataImportFetch;
  private readonly timeoutMs: number;

  constructor(options: MetadataImportClientOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  private async fetchJson(
    url: string,
    source: MetadataImportSource,
    apiKey?: string,
  ): Promise<unknown> {
    const headers: Record<string, string> = { accept: "application/json" };
    // TMDb v4 read-access tokens are JWTs and must be sent as a Bearer
    // token; v3 API keys go in the `api_key` query param instead. Sending
    // a v4 token as `?api_key=` yields a 401 from TMDb (deep-scan fix:
    // this was a common reason TMDb import "didn't work" — the dashboard
    // prominently issues the v4 token).
    if (source === "tmdb" && apiKey && isTmdbV4Token(apiKey)) {
      headers.authorization = `Bearer ${apiKey}`;
    }

    for (let attempt = 1; ; attempt += 1) {
      const isLastAttempt = attempt >= MAX_ATTEMPTS;
      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          signal: AbortSignal.timeout(this.timeoutMs),
          headers,
        });
      } catch {
        if (isLastAttempt) throw providerUnavailable(source);
        await sleep(retryDelayMs(undefined, attempt));
        continue;
      }

      if (!response.ok) {
        // 401/403 means the configured key was rejected — surface that (still
        // redacted: no key material) instead of a generic outage message.
        if (response.status === 401 || response.status === 403) {
          throw new AppError(
            503,
            "ERR_PROVIDER_UNAVAILABLE",
            source === "tmdb"
              ? "TMDb rejected the configured API key — check TMDB_API_KEY (v3 key or v4 access token) or the metadata_tmdb provider config"
              : "OMDb rejected the configured API key — check OMDB_API_KEY or the metadata_omdb provider config",
          );
        }
        if (RETRYABLE_STATUSES.has(response.status) && !isLastAttempt) {
          await response.body?.cancel().catch(() => undefined);
          await sleep(retryDelayMs(response, attempt));
          continue;
        }
        throw providerUnavailable(source);
      }

      try {
        return (await response.json()) as unknown;
      } catch {
        if (isLastAttempt) throw providerUnavailable(source);
        await sleep(retryDelayMs(undefined, attempt));
      }
    }
  }

  async search(input: {
    source: MetadataImportSource;
    query: string;
    year?: number | undefined;
    mediaType?: MetadataImportMediaType | undefined;
    apiKey: string;
  }): Promise<MetadataImportSearchResult[]> {
    if (input.source === "tmdb") {
      const params = new URLSearchParams({
        query: input.query,
        include_adult: "false",
      });
      if (!isTmdbV4Token(input.apiKey)) params.set("api_key", input.apiKey);
      if (input.year !== undefined) params.set("year", String(input.year));
      // Movie/TV tab filter: dedicated endpoints instead of /search/multi
      // (multi mixes both; the per-type endpoints return one media kind).
      const segment = input.mediaType === "series" ? "tv" : input.mediaType === "movie" ? "movie" : null;
      const path = segment ? `/search/${segment}` : "/search/multi";
      const payload = await this.fetchJson(
        `${TMDB_BASE_URL}${path}?${params.toString()}`,
        "tmdb",
        input.apiKey,
      );
      return mapTmdbSearchResults(payload, input.mediaType);
    }
    const params = new URLSearchParams({
      apikey: input.apiKey,
      s: input.query,
      // Previously hard-coded to movies; the Movie/TV tab now drives this.
      type: input.mediaType === "series" ? "series" : "movie",
    });
    const payload = await this.fetchJson(`${OMDB_BASE_URL}?${params.toString()}`, "omdb");
    const results = mapOmdbSearchResults(payload);
    return input.mediaType ? results.filter((r) => r.mediaType === input.mediaType) : results;
  }

  async getDraft(input: {
    source: MetadataImportSource;
    externalId: string;
    mediaType?: MetadataImportMediaType | undefined;
    includeSeasonsAndEpisodes?: boolean | undefined;
    apiKey: string;
  }): Promise<MetadataImportDraft> {
    const includeTree = input.includeSeasonsAndEpisodes !== false;
    if (input.source === "tmdb") {
      const mediaType = input.mediaType ?? "movie";
      const segment = mediaType === "movie" ? "movie" : "tv";
      const base = `${TMDB_BASE_URL}/${segment}/${encodeURIComponent(input.externalId)}`;
      // Per the TMDb reference, detail endpoints accept `append_to_response`
      // (max 20 items): credits/external_ids/ratings ride along in one
      // request instead of per-endpoint fan-out. v3 keys still ride api_key.
      const params = new URLSearchParams({
        append_to_response: `credits,external_ids,${mediaType === "series" ? "content_ratings" : "release_dates"}`,
      });
      if (!isTmdbV4Token(input.apiKey)) params.set("api_key", input.apiKey);
      const detail = await this.fetchJson(`${base}?${params.toString()}`, "tmdb", input.apiKey);
      const merged =
        typeof detail === "object" && detail !== null
          ? (detail as Record<string, unknown>)
          : {};
      if (!merged.title && !merged.name) throw notFound("tmdb");
      const draft = mapTmdbDetailToImportDraft(merged, mediaType);

      if (mediaType === "series" && includeTree && Array.isArray(merged.seasons)) {
        const seasons: MetadataImportSeasonDraft[] = [];
        const seasonNumbers = merged.seasons
          .map((s) =>
            s && typeof s === "object" ? (s as Record<string, unknown>).season_number : undefined,
          )
          .filter((n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1);
        for (const seasonNumber of seasonNumbers) {
          const seasonParams = new URLSearchParams();
          if (!isTmdbV4Token(input.apiKey)) seasonParams.set("api_key", input.apiKey);
          const qs = seasonParams.toString();
          const seasonUrl = `${TMDB_BASE_URL}/tv/${encodeURIComponent(input.externalId)}/season/${seasonNumber}${qs ? `?${qs}` : ""}`;
          try {
            const seasonPayload = await this.fetchJson(seasonUrl, "tmdb", input.apiKey);
            seasons.push(mapTmdbSeasonDetailToDraft(seasonPayload, draft.slug, draft.title));
          } catch {
            // Skip individual missing/unavailable season payloads without failing the series import.
          }
        }
        if (seasons.length > 0) {
          draft.seasons = seasons;
        }
      }
      return draft;
    }

    const params = new URLSearchParams({
      apikey: input.apiKey,
      i: input.externalId,
      plot: "full",
    });
    const payload = await this.fetchJson(`${OMDB_BASE_URL}?${params.toString()}`, "omdb");
    const record = typeof payload === "object" && payload !== null ? (payload as Record<string, unknown>) : {};
    if (record.Response === "False" || !record.Title) {
      throw notFound("omdb");
    }
    const draft = mapOmdbDetailToImportDraft(payload);
    if (draft.type === "series" && includeTree && draft.numberOfSeasons && draft.numberOfSeasons > 0) {
      const seasons: MetadataImportSeasonDraft[] = [];
      for (let s = 1; s <= draft.numberOfSeasons; s += 1) {
        const seasonParams = new URLSearchParams({
          apikey: input.apiKey,
          i: input.externalId,
          Season: String(s),
        });
        try {
          const seasonPayload = await this.fetchJson(`${OMDB_BASE_URL}?${seasonParams.toString()}`, "omdb");
          const seasonRec =
            typeof seasonPayload === "object" && seasonPayload !== null
              ? (seasonPayload as Record<string, unknown>)
              : {};
          if (seasonRec.Response !== "False") {
            seasons.push(mapOmdbSeasonDetailToDraft(seasonPayload, draft.slug, draft.title, s));
          }
        } catch {
          // Skip unavailable season responses cleanly.
        }
      }
      if (seasons.length > 0) {
        draft.seasons = seasons;
      }
    }
    return draft;
  }
}
