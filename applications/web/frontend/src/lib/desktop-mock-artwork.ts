import type { ExperienceSectionDto, TitleSummaryDto } from "@tongdontv/react-shared-models";

const BANNER_POOL = [
  "/mock/banner_horizon_signal.webp",
  "/mock/banner_neon_meridian.webp",
  "/mock/banner_dramas.webp",
  "/mock/banner_genres.webp",
  "/mock/banner_live_tv.webp",
  "/mock/banner_mix.webp",
  "/mock/banner_movies.webp",
  "/mock/banner_shorts.webp",
  "/mock/banner_tv_shows.webp",
  "/mock/banner_videos.webp",
] as const;

const POSTER_POOL = [
  "/mock/poster_horizon_signal.webp",
  "/mock/poster_neon_meridian.webp",
  "/mock/poster_01.webp",
  "/mock/poster_02.webp",
  "/mock/poster_03.webp",
  "/mock/poster_04.webp",
  "/mock/poster_05.webp",
  "/mock/poster_06.webp",
] as const;

const STILL_POOL = [
  "/mock/still_ghost_relay.webp",
  "/mock/still_01.webp",
  "/mock/still_02.webp",
  "/mock/still_03.webp",
  "/mock/still_04.webp",
] as const;

const CAST_POOL = [
  "/mock/cast_01.webp",
  "/mock/cast_02.webp",
  "/mock/cast_03.webp",
  "/mock/cast_04.webp",
  "/mock/cast_05.webp",
  "/mock/cast_06.webp",
  "/mock/cast_07.webp",
  "/mock/cast_08.webp",
  "/mock/cast_09.webp",
  "/mock/cast_10.webp",
  "/mock/cast_11.webp",
  "/mock/cast_12.webp",
  "/mock/cast_13.webp",
] as const;

/** Deterministic FNV-1a 32-bit hash matching DesktopMockArtwork._stableHash. */
export function stableArtworkHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

function pickFromPool(pool: readonly string[], seed: string): string {
  const key = seed.trim().toLowerCase() || "tongdon";
  return pool[stableArtworkHash(key) % pool.length] ?? pool[0]!;
}

export const DesktopMockArtwork = {
  bannerFor(title?: Pick<TitleSummaryDto, "slug" | "title"> | null): string {
    const slug = (title?.slug ?? "").trim().toLowerCase();
    if (slug.includes("horizon-signal")) return "/mock/banner_horizon_signal.webp";
    if (slug.includes("neon-meridian")) return "/mock/banner_neon_meridian.webp";
    return pickFromPool(BANNER_POOL, slug || title?.title || "banner");
  },

  posterFor(title?: Pick<TitleSummaryDto, "slug" | "title"> | null): string {
    const slug = (title?.slug ?? "").trim().toLowerCase();
    if (slug.includes("horizon-signal")) return "/mock/poster_horizon_signal.webp";
    if (slug.includes("neon-meridian")) return "/mock/poster_neon_meridian.webp";
    return pickFromPool(POSTER_POOL, slug || title?.title || "poster");
  },

  stillFor(title?: Pick<TitleSummaryDto, "slug" | "title"> | null): string {
    const slug = (title?.slug ?? "").trim().toLowerCase();
    if (slug.includes("neon-meridian-s1-e1")) return "/mock/still_ghost_relay.webp";
    return pickFromPool(STILL_POOL, slug || title?.title || "still");
  },

  listThumbFor(title?: Pick<TitleSummaryDto, "slug" | "title" | "type"> | null): string {
    if (title?.type?.toLowerCase() === "episode") {
      return DesktopMockArtwork.stillFor(title);
    }
    return DesktopMockArtwork.posterFor(title);
  },

  castPortraitFor(name: string): string {
    return pickFromPool(CAST_POOL, name);
  },

  bannerForSection(section: Pick<ExperienceSectionDto, "id" | "title" | "headline" | "type">): string {
    const text = `${section.title ?? ""} ${section.headline ?? ""} ${section.type}`.toLowerCase();
    if (text.includes("live")) return "/mock/banner_live_tv.webp";
    if (text.includes("short")) return "/mock/banner_shorts.webp";
    if (text.includes("video")) return "/mock/banner_videos.webp";
    if (text.includes("movie")) return "/mock/banner_movies.webp";
    if (text.includes("drama")) return "/mock/banner_dramas.webp";
    if (text.includes("genre")) return "/mock/banner_genres.webp";
    if (text.includes("tv") || text.includes("series") || text.includes("show")) {
      return "/mock/banner_tv_shows.webp";
    }
    if (text.includes("mix") || text.includes("home")) return "/mock/banner_mix.webp";
    return pickFromPool(BANNER_POOL, section.id);
  },
};
