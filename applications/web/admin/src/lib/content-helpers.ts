import type { BadgeTone } from "@tongdontv/react-design-system";
import type { CastCrewMemberDto, TitleType } from "@tongdontv/react-shared-models";

export const TITLE_TYPES: readonly TitleType[] = [
  "movie",
  "series",
  "season",
  "episode",
  "short",
  "trailer",
  "audio",
  "live_tv",
];

/**
 * CR-032 per-media library config: each Admin library route maps to a set of
 * `TitleType` values (queried server-side) plus display/edit affordances.
 * Movies keeps the legacy `/content` route; the CR-031 import card moved to
 * `/content/import` (TASK-097).
 */
export interface MediaLibraryConfig {
  id: "movies" | "tv" | "seasons" | "episodes" | "live" | "videos" | "shorts";
  label: string;
  route: string;
  types: readonly TitleType[];
  defaultCreateType: TitleType;
  /** Extra columns shown in the library table for this media. */
  showParentColumn: boolean;
  /** TMDb/OMDb only catalog movies & TV: Live TV, Videos and Shorts import
   *  by CSV only (no provider catalog exists for them). */
  csvOnlyImport?: boolean;
}

export const MEDIA_LIBRARIES: readonly MediaLibraryConfig[] = [
  {
    id: "movies",
    label: "Movies",
    route: "/content",
    types: ["movie"],
    defaultCreateType: "movie",
    showParentColumn: false,
  },
  {
    id: "tv",
    label: "TV Shows",
    route: "/content/tv",
    types: ["series"],
    defaultCreateType: "series",
    showParentColumn: false,
  },
  {
    id: "seasons",
    label: "Seasons",
    route: "/content/tv/seasons",
    types: ["season"],
    defaultCreateType: "season",
    showParentColumn: true,
    csvOnlyImport: true,
  },
  {
    id: "episodes",
    label: "Episodes",
    route: "/content/tv/episodes",
    types: ["episode"],
    defaultCreateType: "episode",
    showParentColumn: true,
    csvOnlyImport: true,
  },
  {
    id: "live",
    label: "Live TV",
    route: "/content/live",
    types: ["live_tv"],
    defaultCreateType: "live_tv",
    showParentColumn: false,
    csvOnlyImport: true,
  },
  {
    id: "videos",
    label: "Videos",
    route: "/content/videos",
    types: ["trailer", "audio"],
    defaultCreateType: "trailer",
    showParentColumn: false,
    csvOnlyImport: true,
  },
  {
    id: "shorts",
    label: "Shorts",
    route: "/content/shorts",
    types: ["short"],
    defaultCreateType: "short",
    showParentColumn: false,
    csvOnlyImport: true,
  },
];

/** Longest-prefix route match so `/content/tv` does not fall through to Movies. */
export function resolveMediaLibrary(pathname: string): MediaLibraryConfig {
  const matches = MEDIA_LIBRARIES.filter(
    (lib) => pathname === lib.route || pathname.startsWith(`${lib.route}/`),
  ).sort((a, b) => b.route.length - a.route.length);
  return matches[0] ?? MEDIA_LIBRARIES[0]!;
}

export function mediaLibraryForType(type: string): MediaLibraryConfig {
  return (
    MEDIA_LIBRARIES.find((lib) => (lib.types as readonly string[]).includes(type)) ??
    MEDIA_LIBRARIES[0]!
  );
}

// CR-032 deep-scan fix: `archived` is no longer offered as an Admin filter
// (backend enum value retained for one release for stored rows).
export const EDITORIAL_STATUSES = [
  "draft",
  "review",
  "approved",
  "scheduled",
  "published",
] as const;

export const MATURITY_RATINGS = ["g", "pg", "pg13", "tv14", "r"] as const;

export const ASSET_KINDS = [
  "video_source",
  "audio",
  "subtitle",
  "poster",
  "backdrop",
  "tv_artwork",
] as const;

export type AssetKindOption = (typeof ASSET_KINDS)[number];

export function parseCsvList(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseCastCrewLines(raw: string): CastCrewMemberDto[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [nameRaw, roleRaw] = line.split(":");
      return {
        name: (nameRaw ?? "").trim() || "Unknown",
        role: (roleRaw ?? "").trim() || "Cast",
      };
    });
}

export function formatCastCrewLines(list?: CastCrewMemberDto[]): string {
  if (!list || list.length === 0) return "";
  return list.map((m) => `${m.name}:${m.role}`).join("\n");
}

export function statusBadgeTone(status?: string): BadgeTone {
  switch (status) {
    case "published":
      return "success";
    case "review":
    case "approved":
    case "scheduled":
      return "info";
    case "archived":
    case "unpublished":
      return "coral";
    default:
      return "neutral";
  }
}

export function buildAssetUploadMeta(
  id: string,
  title: string,
  kind: AssetKindOption,
): { filename: string; contentType: string } {
  const ext =
    kind === "poster" || kind === "backdrop" || kind === "tv_artwork"
      ? "jpg"
      : kind === "subtitle"
        ? "vtt"
        : "mp4";
  const contentType = ext === "jpg" ? "image/jpeg" : ext === "vtt" ? "text/vtt" : "video/mp4";
  const safeSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "media";
  return {
    filename: `${safeSlug}-${kind}.${ext}`,
    contentType,
  };
}
