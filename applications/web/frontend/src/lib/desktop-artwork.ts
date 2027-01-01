import type { TitleDetailDto, TitleSummaryDto } from "@tongdontv/react-shared-models";
import { DesktopMockArtwork } from "@/lib/desktop-mock-artwork";

export interface DesktopArtwork {
  posterUrl?: string | undefined;
  backdropUrl?: string | undefined;
  thumbnailUrl?: string | undefined;
}

export interface DesktopCastMember {
  name: string;
  role: string;
  avatarUrl?: string | undefined;
}

export interface DesktopTitleExtras {
  artwork: DesktopArtwork;
  tagline?: string | undefined;
  genres: string[];
  publishAt?: string | undefined;
  runtimeMinutes?: number | undefined;
  viewCount?: number | undefined;
  rating?: number | undefined;
  spokenLanguages: string[];
  productionCountries: string[];
  productionCompanies: string[];
  relatedTitleIds: string[];
  parentTitleId?: string | undefined;
  castMembers: DesktopCastMember[];
  crewMembers: DesktopCastMember[];
}

const CREW_ROLE_PATTERN =
  /director|creator|writer|producer|screenplay|showrunner|composer|editor|cinematograph|choreograph|designer/i;

export function cleanArtworkUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.host) {
      return trimmed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function extractDesktopTitleExtras(detail: TitleDetailDto): DesktopTitleExtras {
  const meta = (detail.metadata ?? {}) as Record<string, unknown>;
  const detailAny = detail as unknown as Record<string, unknown>;

  const posterUrl = cleanArtworkUrl(
    (detailAny.posterUrl as string | undefined) ?? (meta.posterUrl as string | undefined),
  );
  const backdropUrl = cleanArtworkUrl(
    (detailAny.backdropUrl as string | undefined) ??
      (meta.backdropUrl as string | undefined) ??
      (meta.artworkUrl as string | undefined),
  );
  const thumbnailUrl = cleanArtworkUrl(
    (detailAny.thumbnailUrl as string | undefined) ??
      (meta.thumbnailUrl as string | undefined) ??
      (meta.stillUrl as string | undefined),
  );

  const rawRating = Number(detailAny.rating ?? meta.imdbRating ?? meta.rating ?? 0);
  const rating = rawRating > 0 && rawRating <= 10 ? rawRating : undefined;

  const rawRuntime = Number(detailAny.runtimeMinutes ?? meta.runtimeMinutes ?? meta.runtime ?? 0);
  const runtimeMinutes = rawRuntime > 0 ? rawRuntime : undefined;

  const rawViews = Number(detailAny.viewCount ?? meta.viewCount ?? meta.views ?? 0);
  const viewCount = rawViews > 0 ? rawViews : undefined;

  const castCrew = Array.isArray(detail.castCrew) ? detail.castCrew : [];
  const castMembers: DesktopCastMember[] = [];
  const crewMembers: DesktopCastMember[] = [];

  for (const member of castCrew) {
    const m = member as unknown as Record<string, unknown>;
    const entry: DesktopCastMember = {
      name: String(m.name ?? ""),
      role: String(m.role ?? ""),
      avatarUrl: cleanArtworkUrl(
        (m.avatarUrl as string | undefined) ??
          (m.profileUrl as string | undefined) ??
          (m.thumbnailUrl as string | undefined) ??
          (m.imageUrl as string | undefined),
      ),
    };
    if (!entry.name) continue;
    if (CREW_ROLE_PATTERN.test(entry.role)) {
      crewMembers.push(entry);
    } else {
      castMembers.push(entry);
    }
  }

  return {
    artwork: { posterUrl, backdropUrl, thumbnailUrl },
    tagline: (meta.tagline as string | undefined) ?? undefined,
    genres: Array.isArray(detail.genres) ? detail.genres : [],
    publishAt: (detailAny.publishAt as string | undefined) ?? (meta.releaseDate as string | undefined),
    runtimeMinutes,
    viewCount,
    rating,
    spokenLanguages: Array.isArray(meta.spokenLanguages)
      ? (meta.spokenLanguages as string[])
      : [],
    productionCountries: Array.isArray(meta.productionCountries)
      ? (meta.productionCountries as string[])
      : [],
    productionCompanies: Array.isArray(meta.productionCompanies)
      ? (meta.productionCompanies as string[])
      : [],
    relatedTitleIds: Array.isArray(meta.relatedTitleIds)
      ? (meta.relatedTitleIds as string[])
      : [],
    parentTitleId: (detailAny.parentTitleId as string | undefined) ?? undefined,
    castMembers,
    crewMembers,
  };
}

export function resolveDesktopBackdrop(
  title: Pick<TitleSummaryDto, "slug" | "title"> | null | undefined,
  extras?: DesktopTitleExtras | null,
  explicitUrl?: string | null,
): string {
  return (
    cleanArtworkUrl(explicitUrl) ??
    extras?.artwork.backdropUrl ??
    extras?.artwork.thumbnailUrl ??
    extras?.artwork.posterUrl ??
    DesktopMockArtwork.bannerFor(title)
  );
}

export function resolveDesktopPoster(
  title: Pick<TitleSummaryDto, "slug" | "title"> | null | undefined,
  extras?: DesktopTitleExtras | null,
): string {
  return (
    extras?.artwork.posterUrl ??
    extras?.artwork.thumbnailUrl ??
    extras?.artwork.backdropUrl ??
    DesktopMockArtwork.posterFor(title)
  );
}
