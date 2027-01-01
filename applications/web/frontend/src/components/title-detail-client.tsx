"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type JSX } from "react";
import { ApiClientError } from "@tongdontv/react-api-client";
import type { PlaybackAuthorizationDto, TitleDetailDto } from "@tongdontv/react-shared-models";
import { Skeleton, Toast } from "@tongdontv/react-design-system";
import { ConsumerNav } from "@/components/consumer-nav";
import { createBrowserApiClient } from "@/lib/api";
import { extractDesktopTitleExtras, resolveDesktopBackdrop } from "@/lib/desktop-artwork";
import { DesktopMockArtwork } from "@/lib/desktop-mock-artwork";
import { loadDesktopResume, saveDesktopResume } from "@/lib/desktop-resume";
import { useDesktopPlaylists } from "@/components/desktop-playlist-provider";
import { useSessionStore } from "@/stores/session-store";

export interface TitleDetailClientProps {
  slug: string;
}

type DesktopDetailTab =
  | "overview"
  | "episodes"
  | "casts"
  | "crew"
  | "recommendedMenu"
  | "relatedMovies"
  | "reviews";

function isTvLikeType(type: string): boolean {
  const t = type.toLowerCase();
  return t.includes("series") || t.includes("season") || t.includes("episode") || t.includes("tv") || t.includes("show");
}

export function TitleDetailClient({ slug }: TitleDetailClientProps): JSX.Element {
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const playlistCtx = useDesktopPlaylists();
  const [title, setTitle] = useState<TitleDetailDto | null>(null);
  const [selectedSeasonId, setSelectedSeasonId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DesktopDetailTab>("overview");
  const [savedWatchList, setSavedWatchList] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedResumeSeconds, setSavedResumeSeconds] = useState(0);

  const [inlineGrant, setInlineGrant] = useState<PlaybackAuthorizationDto | null>(null);
  const [playbackLoading, setPlaybackLoading] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    createBrowserApiClient()
      .getCatalogTitle(slug, activeProfileId ?? undefined)
      .then((res) => {
        if (!active) return;
        setTitle(res.data);
        const firstSeason = res.data.seasons?.[0];
        setSelectedSeasonId(firstSeason ? firstSeason.id : null);
        setSavedResumeSeconds(loadDesktopResume(res.data.slug));
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError ? err.message : "Unable to load title details.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, activeProfileId]);

  const extras = useMemo(() => (title ? extractDesktopTitleExtras(title) : null), [title]);
  const tabs: DesktopDetailTab[] = useMemo(() => {
    if (!title) return ["overview"];
    const base: DesktopDetailTab[] = ["overview"];
    if (isTvLikeType(title.type)) base.push("episodes");
    base.push("casts", "crew", "recommendedMenu", "relatedMovies", "reviews");
    return base;
  }, [title]);

  const handleStartInlinePlayback = async () => {
    if (!title) return;
    if (!activeProfileId) {
      setPlaybackError("Select a viewer profile before watching.");
      return;
    }
    setPlaybackLoading(true);
    setPlaybackError(null);
    try {
      const client = createBrowserApiClient();
      const devices = await client.listDevices().catch(() => ({ data: [] }));
      const deviceId = devices.data[0]?.id;
      if (!deviceId) {
        setPlaybackError("Register this browser/device in Account before playing.");
        return;
      }
      const grant = await client.authorizePlayback({
        titleId: title.id,
        profileId: activeProfileId,
        deviceId,
        preferredProtocol: "hls",
      });
      setInlineGrant(grant);
    } catch (err) {
      setPlaybackError(err instanceof ApiClientError ? err.message : "Unable to start playback.");
    } finally {
      setPlaybackLoading(false);
    }
  };

  const handleStopInlinePlayback = async () => {
    if (inlineGrant && title) {
      saveDesktopResume(title.slug, savedResumeSeconds);
      await createBrowserApiClient()
        .stopPlayback({ sessionId: inlineGrant.sessionId, positionSeconds: savedResumeSeconds })
        .catch(() => {});
    }
    setInlineGrant(null);
  };

  const backdrop = title ? resolveDesktopBackdrop(title, extras) : "";
  const inPlaylist = title ? Boolean(playlistCtx?.savedSlugs.has(title.slug.toLowerCase())) : false;
  const activeSeason = title?.seasons?.find((s) => s.id === (selectedSeasonId ?? title.seasons?.[0]?.id));
  const synopsis = title?.synopsis ?? "";
  const needsReadMore = synopsis.length > 150;

  return (
    <div className="desktop-detail-root">
      <ConsumerNav />
      {loading ? (
        <div style={{ padding: "88px 32px" }}>
          <Skeleton height={160} label="Loading title details" />
        </div>
      ) : errorMessage ? (
        <div style={{ padding: "88px 32px" }}>
          <h1>Title Unavailable</h1>
          <Toast tone="danger" message={errorMessage} />
        </div>
      ) : title ? (
        <div
          className="desktop-detail-stage"
          data-testid="desktop-detail-artwork"
          style={{ backgroundImage: `url(${backdrop})` }}
        >
          <div className="desktop-detail-scrim" />

          {/* Left Main Content */}
          <main className="desktop-detail-main">
            <Link href="/browse" className="desktop-btn-ghost" data-testid="desktop-title-back" style={{ justifySelf: "start" }}>
              ← Back
            </Link>

            <h1 data-testid="desktop-detail-title">{title.title}</h1>
            <div className="desktop-detail-genres" data-testid="desktop-detail-genres">
              {title.type.toUpperCase()}
              {extras?.publishAt ? ` • ${extras.publishAt.slice(0, 4)}` : ""}
              {extras?.genres.length ? ` • ${extras.genres.join(", ")}` : ""}
              {extras?.rating ? ` • ${extras.rating.toFixed(1)}/10` : ""}
            </div>

            {synopsis ? (
              <div className="desktop-detail-synopsis-wrap">
                <p
                  data-testid="desktop-detail-synopsis"
                  className={!synopsisExpanded && needsReadMore ? "is-clamped" : ""}
                >
                  {synopsis}
                </p>
                {needsReadMore ? (
                  <button
                    type="button"
                    className="desktop-read-more-btn"
                    data-testid="desktop-detail-read-more"
                    onClick={() => setSynopsisExpanded((v) => !v)}
                  >
                    {synopsisExpanded ? "Read Less" : "Read More"}
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="desktop-detail-meta-row">
              {extras?.runtimeMinutes ? (
                <span data-testid="desktop-detail-runtime">{extras.runtimeMinutes} min</span>
              ) : null}
              {extras?.viewCount ? (
                <span data-testid="desktop-detail-views">{extras.viewCount.toLocaleString()} views</span>
              ) : null}
              {extras?.rating ? (
                <span className="desktop-imdb-badge" data-testid="desktop-detail-imdb">
                  IMDb {extras.rating.toFixed(1)}
                </span>
              ) : null}
              <span className="desktop-rating-badge" data-testid="desktop-detail-rating">
                {title.maturityRating.toUpperCase()}
              </span>
            </div>

            {savedResumeSeconds > 0 ? (
              <div className="desktop-detail-banner" data-testid="desktop-resume-banner">
                Resume available at {Math.floor(savedResumeSeconds)}s
              </div>
            ) : null}

            {playbackError ? <Toast tone="danger" message={playbackError} /> : null}
            {notice ? (
              <div className="desktop-detail-notice" data-testid="desktop-detail-notice">
                {notice}
              </div>
            ) : null}

            {inlineGrant ? (
              <div className="desktop-inline-player">
                <video controls src={inlineGrant.streamUrl} style={{ width: "100%", borderRadius: "14px" }} />
                <button
                  type="button"
                  className="desktop-btn-ghost"
                  data-testid="desktop-stop-playback"
                  onClick={() => void handleStopInlinePlayback()}
                >
                  Stop Playback
                </button>
              </div>
            ) : null}

            <div className="desktop-detail-actions">
              <button
                type="button"
                className="desktop-btn-accent"
                data-testid="desktop-watch-now"
                disabled={playbackLoading}
                onClick={() => void handleStartInlinePlayback()}
              >
                {playbackLoading ? "Starting..." : "Start Watching"}
              </button>
              <Link href={`/watch/${title.id}`} className="desktop-btn-ghost">
                Watch Now
              </Link>
              <Link href="/plans" className="desktop-btn-ghost">
                Subscribe or View Plans
              </Link>
              <button
                type="button"
                className="desktop-btn-ghost"
                data-testid="desktop-title-save"
                onClick={() => setSavedWatchList((v) => !v)}
              >
                {savedWatchList ? "In Watch List" : "Watch List"}
              </button>
              <button
                type="button"
                className="desktop-btn-ghost"
                data-testid="desktop-title-favorite"
                aria-label="Favourite"
                onClick={() => setFavorite((v) => !v)}
              >
                {favorite ? "★" : "☆"}
              </button>
              <button
                type="button"
                className="desktop-btn-ghost"
                data-testid="desktop-title-share"
                aria-label="Share"
                onClick={() => {
                  const text = `${title.title} on TongdonTV - /title/${title.slug}`;
                  void navigator.clipboard?.writeText(text);
                  setNotice("Share link copied to clipboard.");
                }}
              >
                Share
              </button>
              <button
                type="button"
                className="desktop-btn-ghost"
                data-testid="desktop-title-add"
                aria-label="Add to Playlist"
                onClick={() => playlistCtx?.openAddToPlaylist(title)}
              >
                {inPlaylist ? "In Playlist" : "+ Playlist"}
              </button>
              <button
                type="button"
                className="desktop-btn-ghost"
                data-testid="desktop-title-download"
                aria-label="Download"
                onClick={() => setNotice("Downloads are not available for this title yet.")}
              >
                Download
              </button>
            </div>

            {/* Bottom Fact Strip */}
            <div className="desktop-detail-facts">
              <div data-testid="desktop-detail-fact-language">
                <span>Language</span>
                <strong>{extras?.spokenLanguages.join(", ") || "Original"}</strong>
              </div>
              <div data-testid="desktop-detail-fact-release">
                <span>Release</span>
                <strong>{extras?.publishAt?.slice(0, 10) || "TBA"}</strong>
              </div>
              <div data-testid="desktop-detail-fact-runtime">
                <span>Runtime</span>
                <strong>{extras?.runtimeMinutes ? `${extras.runtimeMinutes} min` : "—"}</strong>
              </div>
              <div data-testid="desktop-detail-fact-country">
                <span>Country</span>
                <strong>{extras?.productionCountries.join(", ") || "Global"}</strong>
              </div>
              <div data-testid="desktop-detail-fact-genre">
                <span>Genre</span>
                <strong>{extras?.genres.join(", ") || title.type}</strong>
              </div>
            </div>

            {title.type === "series" && title.seasons && title.seasons.length > 0 ? (
              <div className="desktop-detail-seasons" data-testid="consumer-seasons-episodes">
                <h2>Seasons &amp; Episodes</h2>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }} role="tablist" aria-label="Seasons">
                  {title.seasons.map((season, idx) => {
                    const active = (selectedSeasonId ?? title.seasons?.[0]?.id) === season.id;
                    const sNum = season.seasonNumber ?? season.metadata?.seasonNumber ?? idx + 1;
                    return (
                      <button
                        key={season.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`desktop-tag-chip ${active ? "is-active" : ""}`}
                        onClick={() => setSelectedSeasonId(season.id)}
                      >
                        Season {sNum}
                      </button>
                    );
                  })}
                </div>
                {activeSeason ? (
                  <div className="desktop-detail-episodes-list">
                    {(activeSeason.episodes ?? []).map((ep, idx) => {
                      const eNum = ep.episodeNumber ?? ep.metadata?.episodeNumber ?? idx + 1;
                      return (
                        <Link key={ep.id} href={`/title/${ep.slug}`} className="desktop-detail-ep-row">
                          <strong>
                            E{eNum}: {ep.title}
                          </strong>
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </main>

          {/* Right Accordion Panel */}
          <aside className="desktop-detail-panel" data-testid="desktop-detail-panel">
            {tabs.map((tab) => {
              const isOpen = activeTab === tab;
              const label =
                tab === "overview"
                  ? "Overview"
                  : tab === "episodes"
                    ? "Episodes"
                    : tab === "casts"
                      ? "Casts"
                      : tab === "crew"
                        ? "Crew"
                        : tab === "recommendedMenu"
                          ? "Recommended Menu"
                          : tab === "relatedMovies"
                            ? "Related Movies"
                            : "Reviews";
              return (
                <div key={tab} className="desktop-detail-accordion">
                  <button
                    type="button"
                    className="desktop-detail-accordion-trigger"
                    data-testid={`desktop-detail-tab-${tab}`}
                    aria-expanded={isOpen}
                    onClick={() => setActiveTab(tab)}
                  >
                    <span>{label}</span>
                    <span>{isOpen ? "−" : "+"}</span>
                  </button>
                  {isOpen ? (
                    <div className="desktop-detail-accordion-body">
                      {tab === "overview" ? (
                        <div className="desktop-detail-overview-rows">
                          {extras?.tagline ? (
                            <em data-testid="desktop-detail-tagline">{extras.tagline}</em>
                          ) : null}
                          <div>Type: {title.type}</div>
                          <div>Rating: {title.maturityRating}</div>
                          <div>Shortcuts: Space/K Play · Left/Right Seek · C Captions · A Audio · Esc Back</div>
                        </div>
                      ) : tab === "casts" ? (
                        extras?.castMembers.length ? (
                          extras.castMembers.map((m, i) => (
                            <div key={`${m.name}-${i}`} className="desktop-credit-row" data-testid={`desktop-detail-cast-${i}`}>
                              <img src={m.avatarUrl || DesktopMockArtwork.castPortraitFor(m.name)} alt={m.name} />
                              <div>
                                <strong>{m.name}</strong>
                                <span>{m.role}</span>
                              </div>
                            </div>
                          ))
                        ) : (
                          <span>No cast listed.</span>
                        )
                      ) : tab === "crew" ? (
                        extras?.crewMembers.length ? (
                          extras.crewMembers.map((m, i) => (
                            <div key={`${m.name}-${i}`} className="desktop-credit-row" data-testid={`desktop-detail-crew-${i}`}>
                              <img src={m.avatarUrl || DesktopMockArtwork.castPortraitFor(m.name)} alt={m.name} />
                              <div>
                                <strong>{m.name}</strong>
                                <span>{m.role}</span>
                              </div>
                            </div>
                          ))
                        ) : (
                          <span>No crew listed.</span>
                        )
                      ) : tab === "reviews" ? (
                        <span>No reviews yet.</span>
                      ) : (
                        <span>Browse {label.toLowerCase()} in the catalog.</span>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </aside>
        </div>
      ) : null}
    </div>
  );
}
