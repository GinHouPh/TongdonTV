"use client";

import Link from "next/link";
import type { JSX } from "react";
import type { TitleSummaryDto } from "@tongdontv/react-shared-models";
import { resolveDesktopBackdrop, resolveDesktopPoster } from "@/lib/desktop-artwork";
import { useDesktopArtwork } from "@/components/desktop-artwork-provider";
import { useDesktopPlaylists } from "@/components/desktop-playlist-provider";

export interface DesktopTitleCardProps {
  item: TitleSummaryDto;
  sectionId: string;
  landscape?: boolean | undefined;
  rank?: number | undefined;
  progressSeconds?: number | undefined;
  durationSeconds?: number | undefined;
  inPlaylist?: boolean | undefined;
  onAddToPlaylist?: ((item: TitleSummaryDto) => void) | undefined;
  onOpenTitle?: ((item: TitleSummaryDto) => void) | undefined;
}

export function DesktopTitleCard({
  item,
  sectionId,
  landscape = false,
  rank,
  progressSeconds,
  durationSeconds,
  inPlaylist = false,
  onAddToPlaylist,
  onOpenTitle,
}: DesktopTitleCardProps): JSX.Element {
  const { extrasBySlug } = useDesktopArtwork([item.slug]);
  const playlistCtx = useDesktopPlaylists();
  const effectiveInPlaylist =
    inPlaylist || Boolean(playlistCtx?.savedSlugs.has(item.slug.trim().toLowerCase()));
  const handleAdd = onAddToPlaylist ?? playlistCtx?.openAddToPlaylist;
  const extras = extrasBySlug[item.slug.trim().toLowerCase()];
  const imageSrc = landscape
    ? resolveDesktopBackdrop(item, extras)
    : resolveDesktopPoster(item, extras);

  const progressPct =
    progressSeconds !== undefined && durationSeconds && durationSeconds > 0
      ? Math.min(100, Math.max(0, (progressSeconds / durationSeconds) * 100))
      : null;

  return (
    <article
      className={`desktop-title-card ${landscape ? "is-landscape" : "is-portrait"}`}
      data-testid={`desktop-card-${sectionId}-${item.id}`}
    >
      <div className="desktop-title-card-media">
        <Link
          href={`/title/${item.slug}`}
          className="desktop-title-card-link"
          onClick={() => onOpenTitle?.(item)}
        >
          <img src={imageSrc} alt={item.title} loading="lazy" />
        </Link>

        {rank !== undefined ? (
          <span
            className="desktop-title-card-rank"
            data-testid={`desktop-rank-${sectionId}-${rank}`}
          >
            {rank}
          </span>
        ) : null}

        <div
          className="desktop-title-card-actions"
          data-testid={`desktop-card-actions-${sectionId}-${item.id}`}
        >
          <Link
            href={`/watch/${item.id}`}
            className="desktop-poster-action"
            aria-label={`Play ${item.title}`}
            data-testid={`desktop-card-play-${sectionId}-${item.id}`}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          </Link>
          <button
            type="button"
            className="desktop-poster-action"
            aria-label={effectiveInPlaylist ? `Saved ${item.title}` : `Add ${item.title} to playlist`}
            data-testid={`desktop-card-add-${sectionId}-${item.id}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleAdd?.(item);
            }}
          >
            {effectiveInPlaylist ? (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            )}
          </button>
          <Link
            href={`/title/${item.slug}`}
            className="desktop-poster-action"
            aria-label={`Info for ${item.title}`}
            data-testid={`desktop-card-info-${sectionId}-${item.id}`}
            onClick={() => onOpenTitle?.(item)}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 10v6M12 7h.01" />
            </svg>
          </Link>
        </div>

        {progressPct !== null ? (
          <div className="desktop-title-card-progress">
            <div style={{ width: `${progressPct}%` }} />
          </div>
        ) : null}
      </div>

      <div className="desktop-title-card-meta">
        <Link href={`/title/${item.slug}`} className="desktop-title-card-title">
          {item.title}
        </Link>
        <div className="desktop-title-card-sub">
          {progressSeconds !== undefined && durationSeconds
            ? `${Math.floor(progressSeconds)}s / ${Math.floor(durationSeconds)}s`
            : `${item.type} · ${item.maturityRating}`}
        </div>
      </div>
    </article>
  );
}
