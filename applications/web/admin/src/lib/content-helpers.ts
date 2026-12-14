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
];

export const EDITORIAL_STATUSES = [
  "draft",
  "review",
  "approved",
  "scheduled",
  "published",
  "archived",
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
