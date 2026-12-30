"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type JSX } from "react";
import {
  buildDesktopLiveTvGuideChannels,
  channelProgrammeAt,
  isProgrammeLiveAt,
  isProgrammePastAt,
  programmeProgressAt,
  type DesktopLiveChannel,
  type DesktopLiveProgramme,
  type DesktopLiveTvGuideConfig,
} from "@/lib/desktop-live-tv";

export type DesktopLiveTvTab = "now" | "movies";

export interface DesktopLiveTvPageProps {
  channels?: DesktopLiveChannel[] | undefined;
  guide?: DesktopLiveTvGuideConfig | undefined;
  now?: Date | undefined;
}

function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function formatEyebrowDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function DesktopLiveTvPage({
  channels: providedChannels,
  guide = {},
  now: fixedNow,
}: DesktopLiveTvPageProps): JSX.Element {
  const [tickNow, setTickNow] = useState<Date>(() => fixedNow ?? new Date());
  const now = fixedNow ?? tickNow;

  useEffect(() => {
    if (fixedNow) return;
    const id = window.setInterval(() => setTickNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, [fixedNow]);

  const channels = useMemo(
    () => buildDesktopLiveTvGuideChannels({ now, config: guide, available: providedChannels }),
    [now, guide, providedChannels],
  );

  const [tab, setTab] = useState<DesktopLiveTvTab>("now");
  const [filterChannelId, setFilterChannelId] = useState<string>("all");
  const [windowOffsetHours, setWindowOffsetHours] = useState(0);
  const [selected, setSelected] = useState<{ channelId: string; programmeId: string } | null>(null);

  const windowStart = useMemo(() => {
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), 0, 0, 0);
    return new Date(base.getTime() + windowOffsetHours * 3600_000);
  }, [now, windowOffsetHours]);
  const windowEnd = useMemo(() => new Date(windowStart.getTime() + 4 * 3600_000), [windowStart]);

  const visibleChannels = useMemo(() => {
    return channels
      .filter((ch) => filterChannelId === "all" || ch.id === filterChannelId)
      .map((ch) => {
        if (tab !== "movies") return ch;
        return { ...ch, programmes: ch.programmes.filter((p) => p.isMovie) };
      })
      .filter((ch) => tab !== "movies" || ch.programmes.length > 0);
  }, [channels, filterChannelId, tab]);

  const heroSelection = useMemo((): {
    channel: DesktopLiveChannel;
    programme: DesktopLiveProgramme;
    nextProgramme: DesktopLiveProgramme | null;
  } | null => {
    if (visibleChannels.length === 0) return null;

    let ch = visibleChannels[0]!;
    let prog: DesktopLiveProgramme | null = null;

    if (!guide.pinHeroToFirstChannel && selected) {
      const foundCh = visibleChannels.find((c) => c.id === selected.channelId);
      const foundProg = foundCh?.programmes.find((p) => p.id === selected.programmeId);
      if (foundCh && foundProg) {
        ch = foundCh;
        prog = foundProg;
      }
    }

    if (!prog) {
      prog = channelProgrammeAt(ch, now);
    }
    if (!prog) return null;

    const idx = ch.programmes.findIndex((p) => p.id === prog.id);
    const nextProgramme = idx >= 0 ? (ch.programmes[idx + 1] ?? null) : null;
    return { channel: ch, programme: prog, nextProgramme };
  }, [visibleChannels, guide.pinHeroToFirstChannel, selected, now]);

  if (!heroSelection) {
    return (
      <div data-testid="desktop-live-empty" className="desktop-live-empty">
        No live TV channels available right now.
      </div>
    );
  }

  const { channel: heroChannel, programme: heroProg, nextProgramme } = heroSelection;
  const progress = programmeProgressAt(heroProg, now);
  const heroIsLive = isProgrammeLiveAt(heroProg, now);
  const hourLabels = Array.from({ length: 5 }, (_, i) =>
    formatClock(new Date(windowStart.getTime() + i * 3600_000)),
  );

  return (
    <div className="desktop-live-root" data-testid="desktop-live-page">
      {/* Hero Preview */}
      <section
        className="desktop-live-hero"
        data-testid="desktop-live-hero"
        style={{ backgroundImage: `url(${heroProg.artworkAsset || heroChannel.heroArtwork})` }}
      >
        <div className="desktop-live-hero-scrim" />
        <div className="desktop-live-hero-content">
          <div className="desktop-live-hero-left">
            <span className="desktop-live-monogram">{heroChannel.monogram}</span>
            <div>
              <div className="desktop-live-eyebrow" data-testid="desktop-live-hero-eyebrow">
                {formatEyebrowDate(heroProg.start)}
                {heroProg.episode ? ` · ${heroProg.episode}` : ""}
              </div>
              <h1 data-testid="desktop-live-hero-title">{heroProg.title}</h1>
            </div>
          </div>

          {nextProgramme ? (
            <div className="desktop-live-next">
              <span>Next Programme</span>
              <strong data-testid="desktop-live-next-title">
                {formatClock(nextProgramme.start)} · {nextProgramme.title}
              </strong>
            </div>
          ) : null}
        </div>

        <div className="desktop-live-progress" data-testid="desktop-live-progress">
          <div
            className="desktop-live-progress-elapsed"
            data-testid="desktop-live-progress-elapsed"
            style={{ width: `${progress * 100}%` }}
          />
          <span
            className="desktop-live-progress-marker"
            data-testid="desktop-live-progress-marker"
            style={{ left: `${progress * 100}%` }}
          />
        </div>
      </section>

      {/* Tabs & Timeline Controls */}
      <div className="desktop-live-toolbar">
        <div className="desktop-live-tabs">
          <button
            type="button"
            data-testid="desktop-live-tab-now"
            className={`desktop-tag-chip ${tab === "now" ? "is-active" : ""}`}
            onClick={() => setTab("now")}
          >
            Now on Live TV
          </button>
          {guide.showMoviesTab !== false ? (
            <button
              type="button"
              data-testid="desktop-live-tab-movies"
              className={`desktop-tag-chip ${tab === "movies" ? "is-active" : ""}`}
              onClick={() => setTab("movies")}
            >
              Movies
            </button>
          ) : null}
        </div>

        <div className="desktop-live-timeline-controls">
          <select
            aria-label="Filter channel"
            data-testid="desktop-live-channel-filter"
            className="desktop-live-select"
            value={filterChannelId}
            onChange={(e) => setFilterChannelId(e.target.value)}
          >
            <option value="all">All channels</option>
            {channels.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="desktop-btn-ghost"
            data-testid="desktop-live-window-prev"
            onClick={() => setWindowOffsetHours((h) => h - 1)}
          >
            -1h
          </button>
          <button
            type="button"
            className="desktop-btn-ghost"
            data-testid="desktop-live-window-next"
            onClick={() => setWindowOffsetHours((h) => h + 1)}
          >
            +1h
          </button>
        </div>
      </div>

      {/* 4-Hour Timeline Header */}
      <div className="desktop-live-hours">
        <div className="desktop-live-channel-spacer" />
        <div className="desktop-live-hour-marks">
          {hourLabels.map((lbl, idx) => (
            <span key={lbl} data-testid={`desktop-live-time-${idx}`}>
              {lbl}
            </span>
          ))}
        </div>
      </div>

      {/* EPG Grid */}
      <div className="desktop-live-grid" data-testid="desktop-live-epg-grid">
        {visibleChannels.map((ch) => {
          const totalMs = windowEnd.getTime() - windowStart.getTime();
          const inWindow = ch.programmes.filter(
            (p) => p.end.getTime() > windowStart.getTime() && p.start.getTime() < windowEnd.getTime(),
          );
          return (
            <div key={ch.id} className="desktop-live-row" data-testid={`desktop-live-row-${ch.id}`}>
              <div className="desktop-live-channel-col" data-testid={`desktop-live-channel-${ch.id}`}>
                <strong>{ch.logoLabel}</strong>
                <span>{ch.category.toLowerCase()}</span>
              </div>
              <div className="desktop-live-cells-track">
                {inWindow.map((prog) => {
                  const clampedStart = Math.max(prog.start.getTime(), windowStart.getTime());
                  const clampedEnd = Math.min(prog.end.getTime(), windowEnd.getTime());
                  const leftPct = ((clampedStart - windowStart.getTime()) / totalMs) * 100;
                  const widthPct = ((clampedEnd - clampedStart) / totalMs) * 100;
                  const isSel = heroProg.id === prog.id && heroChannel.id === ch.id;
                  const status = isProgrammeLiveAt(prog, now)
                    ? "LIVE"
                    : isProgrammePastAt(prog, now)
                      ? "REPLAY"
                      : "UPCOMING";

                  return (
                    <div
                      key={prog.id}
                      role="button"
                      tabIndex={0}
                      data-testid={`desktop-live-cell-${ch.id}-${prog.id}`}
                      className={`desktop-live-cell ${isSel ? "is-selected" : ""}`}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      onClick={() => setSelected({ channelId: ch.id, programmeId: prog.id })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected({ channelId: ch.id, programmeId: prog.id });
                        }
                      }}
                    >
                      <div className="desktop-live-cell-top">
                        <span>{formatClock(prog.start)}</span>
                        <span className="desktop-live-status">{status}</span>
                      </div>
                      <strong>{prog.title}</strong>
                      <Link
                        href={`/watch/${ch.slug}`}
                        className="desktop-live-play-btn"
                        aria-label={`Play ${prog.title}`}
                        data-testid={`desktop-live-play-${ch.id}-${prog.id}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        ▶
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating Preview Card */}
      <Link
        href={`/watch/${heroChannel.slug}`}
        className="desktop-live-preview-card"
        data-testid="desktop-live-preview"
      >
        <img src={heroProg.artworkAsset || heroChannel.heroArtwork} alt={heroProg.title} />
        <div className="desktop-live-preview-label">
          <span className={`desktop-live-dot ${heroIsLive ? "is-live" : ""}`} />
          <span>{heroIsLive ? `LIVE · ${heroProg.title}` : `PREVIEW · ${heroProg.title}`}</span>
        </div>
      </Link>
    </div>
  );
}
