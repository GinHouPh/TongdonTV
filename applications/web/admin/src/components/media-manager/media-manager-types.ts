import type { TitleDetailDto, TitleSummaryDto } from "@tongdontv/react-shared-models";

export type MediaManagerTab =
  | "movies"
  | "tv"
  | "sets"
  | "live"
  | "videos"
  | "persons"
  | "publishing";

export type CompletenessFilter =
  | "all"
  | "missing_metadata"
  | "missing_artwork"
  | "missing_trailer"
  | "missing_subtitles"
  | "missing_video"
  | "no_collection";

export const COMPLETENESS_FILTER_OPTIONS: readonly {
  id: CompletenessFilter;
  label: string;
}[] = [
  { id: "all", label: "All items" },
  { id: "missing_metadata", label: "Missing Metadata (M)" },
  { id: "missing_artwork", label: "Missing Artwork (A)" },
  { id: "missing_trailer", label: "Missing Trailer (T)" },
  { id: "missing_subtitles", label: "Missing Subtitles (S)" },
  { id: "missing_video", label: "Missing Video Source (V)" },
  { id: "no_collection", label: "Unassigned Collection" },
];

export interface TitleCompleteness {
  metadata: boolean;
  artwork: boolean;
  trailer: boolean;
  subtitles: boolean;
  video: boolean;
  score: number;
}

export interface ExtendedMovieFilter {
  completeness: CompletenessFilter;
  yearOp: "eq" | "gte" | "lte";
  year: string;
  genre: string;
  maturityRating: string;
  categoryId: string;
  tagId: string;
  language: string;
  tmdbId: string;
  imdbId: string;
  inCollection: "any" | "yes" | "no";
  duplicatesOnly: boolean;
}

export const DEFAULT_EXTENDED_FILTER: ExtendedMovieFilter = {
  completeness: "all",
  yearOp: "eq",
  year: "",
  genre: "",
  maturityRating: "",
  categoryId: "",
  tagId: "",
  language: "",
  tmdbId: "",
  imdbId: "",
  inCollection: "any",
  duplicatesOnly: false,
};

export interface FilterPreset {
  id: string;
  name: string;
  filter: ExtendedMovieFilter;
}

export function computeCompleteness(
  item: TitleSummaryDto | TitleDetailDto,
): TitleCompleteness {
  const m = item.metadata;
  const hasSynopsis = Boolean(item.synopsis?.trim());
  const hasGenresOrYear = Boolean(
    (item.genres && item.genres.length > 0) || m?.year,
  );
  const metadata = hasSynopsis && hasGenresOrYear;
  const artwork = Boolean(m?.posterUrl?.trim() && m?.backdropUrl?.trim());
  const trailer = Boolean(m?.trailerUrl?.trim());
  const subtitles = Boolean(m?.subtitleSources && m.subtitleSources.length > 0);
  const video = Boolean(
    (m?.videoSources && m.videoSources.length > 0) || item.streamUrl?.trim(),
  );
  const score = [metadata, artwork, trailer, subtitles, video].filter(Boolean).length;
  return { metadata, artwork, trailer, subtitles, video, score };
}

export function matchesCompletenessFilter(
  item: TitleSummaryDto | TitleDetailDto,
  filter: CompletenessFilter,
): boolean {
  if (filter === "all") return true;
  const c = computeCompleteness(item);
  switch (filter) {
    case "missing_metadata":
      return !c.metadata;
    case "missing_artwork":
      return !c.artwork;
    case "missing_trailer":
      return !c.trailer;
    case "missing_subtitles":
      return !c.subtitles;
    case "missing_video":
      return !c.video;
    case "no_collection":
      return (
        (!item.metadata?.collectionIds || item.metadata.collectionIds.length === 0) &&
        !item.metadata?.collectionName?.trim()
      );
  }
}

export function countActiveExtendedFilters(f: ExtendedMovieFilter): number {
  let count = 0;
  if (f.completeness !== "all") count += 1;
  if (f.year.trim()) count += 1;
  if (f.genre.trim()) count += 1;
  if (f.maturityRating) count += 1;
  if (f.categoryId) count += 1;
  if (f.tagId) count += 1;
  if (f.language.trim()) count += 1;
  if (f.tmdbId.trim()) count += 1;
  if (f.imdbId.trim()) count += 1;
  if (f.inCollection !== "any") count += 1;
  if (f.duplicatesOnly) count += 1;
  return count;
}

export function applyExtendedFilter(
  items: readonly TitleSummaryDto[],
  query: string,
  f: ExtendedMovieFilter,
): TitleSummaryDto[] {
  const q = query.trim().toLowerCase();
  const titleCounts = new Map<string, number>();
  if (f.duplicatesOnly) {
    for (const item of items) {
      const k = item.title.trim().toLowerCase();
      titleCounts.set(k, (titleCounts.get(k) ?? 0) + 1);
    }
  }

  return items.filter((item) => {
    const m = item.metadata;
    if (
      q &&
      !item.title.toLowerCase().includes(q) &&
      !item.slug.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (!matchesCompletenessFilter(item, f.completeness)) return false;
    if (f.year.trim()) {
      const targetYear = Number(f.year.trim());
      const itemYear = m?.year ?? null;
      if (!itemYear || Number.isNaN(targetYear)) return false;
      if (f.yearOp === "eq" && itemYear !== targetYear) return false;
      if (f.yearOp === "gte" && itemYear < targetYear) return false;
      if (f.yearOp === "lte" && itemYear > targetYear) return false;
    }
    if (f.genre.trim()) {
      const g = f.genre.trim().toLowerCase();
      if (!(item.genres ?? []).some((x) => x.toLowerCase().includes(g))) {
        return false;
      }
    }
    if (
      f.maturityRating &&
      item.maturityRating.toLowerCase() !== f.maturityRating.toLowerCase()
    ) {
      return false;
    }
    if (f.categoryId && m?.categoryId !== f.categoryId) return false;
    if (f.tagId && !(m?.tagIds ?? []).includes(f.tagId)) return false;
    if (f.language.trim()) {
      const lang = f.language.trim().toLowerCase();
      if ((m?.originalLanguage ?? "").toLowerCase() !== lang) return false;
    }
    if (f.tmdbId.trim() && (m?.tmdbId ?? "") !== f.tmdbId.trim()) return false;
    if (f.imdbId.trim() && (m?.imdbId ?? "") !== f.imdbId.trim()) return false;
    if (f.inCollection !== "any") {
      const hasCol =
        (m?.collectionIds?.length ?? 0) > 0 || Boolean(m?.collectionName?.trim());
      if (f.inCollection === "yes" && !hasCol) return false;
      if (f.inCollection === "no" && hasCol) return false;
    }
    if (f.duplicatesOnly) {
      const k = item.title.trim().toLowerCase();
      if ((titleCounts.get(k) ?? 0) < 2) return false;
    }
    return true;
  });
}

export interface MediaBadgesSummary {
  resolution: string | null;
  audio: string | null;
  runtimeLabel: string | null;
  ratingLabel: string | null;
}

export function extractMediaBadges(
  item: TitleSummaryDto | TitleDetailDto,
): MediaBadgesSummary {
  const m = item.metadata;
  const primaryVideo = m?.videoSources?.[0];
  const primaryAudio = m?.audioSources?.[0];
  const resolution = primaryVideo?.quality?.trim() || null;
  const audio = primaryAudio?.label
    ? `${primaryAudio.label.toUpperCase()} AUDIO`
    : null;
  const runtimeLabel =
    m?.runtimeMinutes && m.runtimeMinutes > 0
      ? `${Math.floor(m.runtimeMinutes / 60)}h ${m.runtimeMinutes % 60}m`
      : null;
  const ratingLabel =
    typeof m?.rating === "number" ? m.rating.toFixed(1) : null;
  return { resolution, audio, runtimeLabel, ratingLabel };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function exportTitlesToCsv(items: readonly TitleSummaryDto[]): string {
  const headers = [
    "slug",
    "type",
    "title",
    "maturityRating",
    "year",
    "genres",
    "tmdbId",
    "imdbId",
    "collectionName",
  ];
  const lines = [headers.join(",")];
  for (const item of items) {
    const m = item.metadata;
    lines.push(
      [
        item.slug,
        item.type,
        item.title,
        item.maturityRating,
        m?.year !== null && m?.year !== undefined ? String(m.year) : "",
        (item.genres ?? []).join(";"),
        m?.tmdbId ?? "",
        m?.imdbId ?? "",
        m?.collectionName ?? "",
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}
