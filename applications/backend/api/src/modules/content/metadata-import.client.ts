import {
  mapOmdbDetailToImportDraft,
  mapOmdbSearchResults,
  mapTmdbDetailToImportDraft,
  mapTmdbSearchResults,
  type MetadataImportDraft,
  type MetadataImportMediaType,
  type MetadataImportSearchResult,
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
    let response: Response;
    try {
      const headers: Record<string, string> = { accept: "application/json" };
      // TMDb v4 read-access tokens are JWTs and must be sent as a Bearer
      // token; v3 API keys go in the `api_key` query param instead. Sending
      // a v4 token as `?api_key=` yields a 401 from TMDb (deep-scan fix:
      // this was a common reason TMDb import "didn't work" — the dashboard
      // prominently issues the v4 token).
      if (source === "tmdb" && apiKey && isTmdbV4Token(apiKey)) {
        headers.authorization = `Bearer ${apiKey}`;
      }
      response = await this.fetchImpl(url, {
        signal: AbortSignal.timeout(this.timeoutMs),
        headers,
      });
    } catch {
      throw providerUnavailable(source);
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
      throw providerUnavailable(source);
    }
    try {
      return (await response.json()) as unknown;
    } catch {
      throw providerUnavailable(source);
    }
  }

  async search(input: {
    source: MetadataImportSource;
    query: string;
    year?: number | undefined;
    apiKey: string;
  }): Promise<MetadataImportSearchResult[]> {
    if (input.source === "tmdb") {
      const params = new URLSearchParams({
        query: input.query,
        include_adult: "false",
      });
      if (!isTmdbV4Token(input.apiKey)) params.set("api_key", input.apiKey);
      if (input.year !== undefined) params.set("year", String(input.year));
      const payload = await this.fetchJson(
        `${TMDB_BASE_URL}/search/multi?${params.toString()}`,
        "tmdb",
        input.apiKey,
      );
      return mapTmdbSearchResults(payload);
    }
    const params = new URLSearchParams({
      apikey: input.apiKey,
      s: input.query,
      type: "movie",
    });
    const payload = await this.fetchJson(`${OMDB_BASE_URL}?${params.toString()}`, "omdb");
    return mapOmdbSearchResults(payload);
  }

  async getDraft(input: {
    source: MetadataImportSource;
    externalId: string;
    mediaType?: MetadataImportMediaType | undefined;
    apiKey: string;
  }): Promise<MetadataImportDraft> {
    if (input.source === "tmdb") {
      const mediaType = input.mediaType ?? "movie";
      const segment = mediaType === "movie" ? "movie" : "tv";
      const base = `${TMDB_BASE_URL}/${segment}/${encodeURIComponent(input.externalId)}`;
      const suffix = isTmdbV4Token(input.apiKey)
        ? ""
        : `?api_key=${encodeURIComponent(input.apiKey)}`;
      const [detail, credits, externalIds, ratings] = await Promise.all([
        this.fetchJson(`${base}${suffix}`, "tmdb", input.apiKey),
        this.fetchJson(`${base}/credits${suffix}`, "tmdb", input.apiKey).catch(() => null),
        this.fetchJson(`${base}/external_ids${suffix}`, "tmdb", input.apiKey).catch(() => null),
        mediaType === "series"
          ? this.fetchJson(`${base}/content_ratings${suffix}`, "tmdb", input.apiKey).catch(() => null)
          : this.fetchJson(`${base}/release_dates${suffix}`, "tmdb", input.apiKey).catch(() => null),
      ]);
      const merged: Record<string, unknown> = {
        ...(typeof detail === "object" && detail !== null ? (detail as Record<string, unknown>) : {}),
      };
      if (credits && typeof credits === "object") merged.credits = credits;
      if (externalIds && typeof externalIds === "object") merged.external_ids = externalIds;
      if (mediaType === "series") {
        if (ratings && typeof ratings === "object") merged.content_ratings = ratings;
      } else if (ratings && typeof ratings === "object") {
        merged.release_dates = ratings;
      }
      if (!merged.title && !merged.name) throw notFound("tmdb");
      return mapTmdbDetailToImportDraft(merged, mediaType);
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
    return mapOmdbDetailToImportDraft(payload);
  }
}
