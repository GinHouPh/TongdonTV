"use client";

import Link from "next/link";
import { useMemo, useState, type JSX } from "react";
import type {
  ContinueWatchingItemDto,
  ExperienceSectionDto,
  TitleSummaryDto,
} from "@tongdontv/react-shared-models";
import { resolveDesktopBackdrop } from "@/lib/desktop-artwork";
import { DesktopMockArtwork } from "@/lib/desktop-mock-artwork";
import { useDesktopArtwork } from "@/components/desktop-artwork-provider";
import { DesktopTitleCard } from "@/components/desktop-title-card";

export function DesktopSeeMoreModal({
  section,
  ranked,
  landscape,
  onClose,
}: {
  section: ExperienceSectionDto;
  ranked: boolean;
  landscape: boolean;
  onClose: () => void;
}): JSX.Element {
  return (
    <div
      className="desktop-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={section.title || "See More"}
      data-testid={`desktop-see-more-${section.id}`}
    >
      <div className="desktop-see-more-dialog">
        <div className="desktop-see-more-head">
          <h2>{section.title || section.headline || "All Titles"}</h2>
          <button
            type="button"
            className="desktop-btn-ghost"
            data-testid={`desktop-see-more-close-${section.id}`}
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <div className={`desktop-see-more-grid ${landscape ? "is-landscape" : "is-portrait"}`}>
          {section.items.map((item, idx) => (
            <DesktopTitleCard
              key={item.id}
              item={item}
              sectionId={`see-more-${section.id}`}
              landscape={landscape}
              rank={ranked ? idx + 1 : undefined}
              onOpenTitle={onClose}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function DesktopPromoBanner({
  section,
  fillViewport = false,
}: {
  section: ExperienceSectionDto;
  fillViewport?: boolean | undefined;
}): JSX.Element {
  const firstItem = section.items[0];
  const { extrasBySlug } = useDesktopArtwork(firstItem ? [firstItem.slug] : []);
  const extras = firstItem ? extrasBySlug[firstItem.slug.trim().toLowerCase()] : undefined;
  const artwork =
    resolveDesktopBackdrop(firstItem, extras, section.artworkUrl) ||
    DesktopMockArtwork.bannerForSection(section);

  const headline = section.headline || section.title || firstItem?.title || "Featured";
  const ctaHref = section.ctaHref || (firstItem ? `/watch/${firstItem.id}` : "/browse");
  const ctaLabel = section.ctaLabel || "Explore Now";

  if (fillViewport) {
    return (
      <section
        className="desktop-promo-full"
        data-testid={`desktop-promo-${section.id}`}
        style={{ backgroundImage: `url(${artwork})` }}
      >
        <div className="desktop-promo-scrim" />
        <div className="desktop-promo-content">
          <h1>{headline}</h1>
          {section.subheadline ? <p>{section.subheadline}</p> : null}
          <Link href={ctaHref} className="desktop-btn-accent" data-testid={`desktop-cta-${section.id}`}>
            {ctaLabel}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="desktop-promo-framed" data-testid={`desktop-promo-${section.id}`}>
      <div>
        <h2>{headline}</h2>
        {section.subheadline ? <p>{section.subheadline}</p> : null}
      </div>
      <Link href={ctaHref} className="desktop-btn-accent" data-testid={`desktop-cta-${section.id}`}>
        {ctaLabel}
      </Link>
    </section>
  );
}

export function DesktopVerticalThumbnailBanner({
  section,
}: {
  section: ExperienceSectionDto;
}): JSX.Element | null {
  const items = useMemo(
    () => (section.maxItems ? section.items.slice(0, section.maxItems) : section.items),
    [section.items, section.maxItems],
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const slugs = useMemo(() => items.map((i) => i.slug), [items]);
  const { extrasBySlug } = useDesktopArtwork(slugs);

  if (items.length === 0) return null;
  const safeIdx = Math.min(activeIndex, items.length - 1);
  const active = items[safeIdx]!;
  const extras = extrasBySlug[active.slug.trim().toLowerCase()];
  const artwork = resolveDesktopBackdrop(active, extras, safeIdx === 0 ? section.artworkUrl : undefined);
  const genres = extras?.genres.length ? extras.genres.slice(0, 3) : section.genres?.slice(0, 3) ?? [active.type];
  const headline = (safeIdx === 0 && section.headline) || active.title;
  const synopsis = (safeIdx === 0 && section.subheadline) || active.synopsis;
  const ctaHref = section.ctaHref || `/watch/${active.id}`;

  return (
    <section className="desktop-section-block" data-testid={`desktop-vertical-banner-${section.id}`}>
      {section.title ? (
        <h2 className="desktop-section-heading" data-testid={`desktop-section-title-${section.id}`}>
          {section.title}
        </h2>
      ) : null}
      <div
        className="desktop-vtb-stage"
        style={{ backgroundImage: `url(${artwork})` }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((i) => (i + 1) % items.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) => (i - 1 + items.length) % items.length);
          }
        }}
      >
        <div className="desktop-vtb-scrim" />
        <div className="desktop-vtb-rail">
          <button
            type="button"
            className="desktop-vtb-nav-btn"
            aria-label="Previous vertical item"
            data-testid={`desktop-vertical-prev-${section.id}`}
            onClick={() => setActiveIndex((i) => (i - 1 + items.length) % items.length)}
          >
            ▲
          </button>
          <div className="desktop-vtb-thumbs">
            {items.map((item, idx) => {
              const itemExtras = extrasBySlug[item.slug.trim().toLowerCase()];
              const thumb = resolveDesktopBackdrop(item, itemExtras);
              const isSelected = idx === safeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`desktop-vtb-thumb ${isSelected ? "is-selected" : ""}`}
                  onClick={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                >
                  <img src={thumb} alt={item.title} />
                  <span>{item.title}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="desktop-vtb-nav-btn"
            aria-label="Next vertical item"
            data-testid={`desktop-vertical-next-${section.id}`}
            onClick={() => setActiveIndex((i) => (i + 1) % items.length)}
          >
            ▼
          </button>
        </div>

        <div className="desktop-vtb-info">
          <div className="desktop-vtb-genres">{genres.join(" · ")}</div>
          <h3>{headline}</h3>
          <div className="desktop-vtb-pills">
            <span>{active.type.toUpperCase()}</span>
            <span>{active.maturityRating.toUpperCase()}</span>
          </div>
          {synopsis ? <p>{synopsis}</p> : null}
          <div className="desktop-vtb-ctas">
            <Link href={ctaHref} className="desktop-btn-accent" data-testid={`desktop-vertical-cta-${section.id}`}>
              {section.ctaLabel || "Watch Now"}
            </Link>
            <Link href={`/title/${active.slug}`} className="desktop-btn-ghost" data-testid={`desktop-vertical-info-${section.id}`}>
              More Info
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function DesktopCardRail({
  section,
  ranked = false,
  landscape = false,
  allowSeeMore = true,
  continueWatching = [],
}: {
  section: ExperienceSectionDto;
  ranked?: boolean | undefined;
  landscape?: boolean | undefined;
  allowSeeMore?: boolean | undefined;
  continueWatching?: ContinueWatchingItemDto[] | undefined;
}): JSX.Element | null {
  const [seeMoreOpen, setSeeMoreOpen] = useState(false);

  const items: TitleSummaryDto[] = useMemo(() => {
    const base =
      section.items.length > 0
        ? section.items
        : continueWatching.map((c) => c.title);
    return section.maxItems ? base.slice(0, section.maxItems) : base;
  }, [section.items, section.maxItems, continueWatching]);

  const progressBySlug = useMemo(() => {
    const map = new Map<string, ContinueWatchingItemDto>();
    for (const cw of continueWatching) {
      map.set(cw.title.slug.toLowerCase(), cw);
    }
    return map;
  }, [continueWatching]);

  if (items.length === 0) return null;

  const showRanks = ranked && section.showRankNumbers !== false;

  return (
    <section className="desktop-section-block" data-testid={`desktop-rail-${section.id}`}>
      <div className="desktop-section-header">
        <h2 className="desktop-section-heading">{section.title || section.headline || "Collection"}</h2>
        {allowSeeMore && section.items.length > 0 ? (
          <button
            type="button"
            className="desktop-see-more-btn"
            data-testid={`desktop-section-see-more-${section.id}`}
            onClick={() => setSeeMoreOpen(true)}
          >
            See More
          </button>
        ) : null}
      </div>

      <div className="desktop-card-rail-scroll">
        {items.map((item, idx) => {
          const cw = progressBySlug.get(item.slug.toLowerCase());
          return (
            <div key={item.id} className="desktop-card-rail-slot">
              <DesktopTitleCard
                item={item}
                sectionId={section.id}
                landscape={landscape}
                rank={showRanks ? idx + 1 : undefined}
                progressSeconds={cw?.positionSeconds}
                durationSeconds={cw?.durationSeconds}
              />
            </div>
          );
        })}
      </div>

      {seeMoreOpen ? (
        <DesktopSeeMoreModal
          section={section}
          ranked={showRanks}
          landscape={landscape}
          onClose={() => setSeeMoreOpen(false)}
        />
      ) : null}
    </section>
  );
}

export function DesktopCollectionGrid({
  section,
}: {
  section: ExperienceSectionDto;
}): JSX.Element | null {
  const items = section.maxItems ? section.items.slice(0, section.maxItems) : section.items;
  if (items.length === 0) return null;
  const landscape = section.cardStyle === "landscape_16_9";

  return (
    <section className="desktop-section-block" data-testid={`desktop-grid-${section.id}`}>
      {section.title ? <h2 className="desktop-section-heading">{section.title}</h2> : null}
      <div className={`desktop-collection-grid ${landscape ? "is-landscape" : "is-portrait"}`}>
        {items.map((item) => (
          <DesktopTitleCard
            key={item.id}
            item={item}
            sectionId={section.id}
            landscape={landscape}
          />
        ))}
      </div>
    </section>
  );
}

export function DesktopGenreTags({
  section,
  onSelectGenre,
}: {
  section: ExperienceSectionDto;
  onSelectGenre?: ((tag: string) => void) | undefined;
}): JSX.Element | null {
  const tags = section.genres?.length ? section.genres : section.tags ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  if (tags.length === 0) return null;

  return (
    <section className="desktop-section-block" data-testid={`desktop-genres-${section.id}`}>
      {section.title ? <h2 className="desktop-section-heading">{section.title}</h2> : null}
      <div className="desktop-tag-chips">
        {tags.map((tag, idx) => {
          const isActive = selected === tag;
          return (
            <button
              key={tag}
              type="button"
              data-testid={`desktop-chip-${section.id}-${idx}`}
              className={`desktop-tag-chip ${isActive ? "is-active" : ""}`}
              onClick={() => {
                setSelected(tag);
                onSelectGenre?.(tag);
              }}
            >
              {tag}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function DesktopPersonsRail({
  section,
}: {
  section: ExperienceSectionDto;
}): JSX.Element | null {
  const persons = section.persons ?? [];
  if (persons.length === 0) return null;

  return (
    <section className="desktop-section-block" data-testid={`desktop-persons-${section.id}`}>
      {section.title ? <h2 className="desktop-section-heading">{section.title}</h2> : null}
      <div className="desktop-persons-rail">
        {persons.map((person, idx) => (
          <div key={`${person.name}-${idx}`} className="desktop-person-card">
            <img
              src={person.avatarUrl || DesktopMockArtwork.castPortraitFor(person.name)}
              alt={person.name}
            />
            <strong>{person.name}</strong>
            {person.role ? <span>{person.role}</span> : null}
          </div>
        ))}
      </div>
    </section>
  );
}

export function DesktopTvSeasonSelector({
  section,
}: {
  section: ExperienceSectionDto;
}): JSX.Element | null {
  const seriesItems = section.items.filter((i) =>
    ["series", "show", "tv_show"].includes(i.type.toLowerCase()),
  );
  const seasonItems = section.items.filter((i) => i.type.toLowerCase() === "season");
  const episodeItems = section.items.filter(
    (i) => !["series", "show", "tv_show", "season"].includes(i.type.toLowerCase()),
  );

  const [selectedShowId, setSelectedShowId] = useState<string>(seriesItems[0]?.id ?? "");
  const [selectedSeasonIdx, setSelectedSeasonIdx] = useState(0);

  const activeShow = seriesItems.find((s) => s.id === selectedShowId) ?? seriesItems[0] ?? section.items[0];
  const { extrasBySlug } = useDesktopArtwork(activeShow ? [activeShow.slug] : []);
  const activeExtras = activeShow ? extrasBySlug[activeShow.slug.trim().toLowerCase()] : undefined;

  if (section.items.length === 0) return null;

  const seasonTabs =
    seasonItems.length > 0
      ? seasonItems.map((s, idx) => ({
          id: s.id,
          label: s.title || `Season ${idx + 1}`,
          episodes: episodeItems,
        }))
      : [{ id: "season-1", label: "Season 1", episodes: episodeItems.length > 0 ? episodeItems : section.items }];

  const activeSeason = seasonTabs[Math.min(selectedSeasonIdx, seasonTabs.length - 1)]!;
  const heroArt = resolveDesktopBackdrop(activeShow, activeExtras, section.artworkUrl);

  return (
    <section className="desktop-section-block" data-testid={`desktop-season-selector-${section.id}`}>
      {section.title ? <h2 className="desktop-section-heading">{section.title}</h2> : null}

      {seriesItems.length > 1 ? (
        <div className="desktop-season-shows">
          {seriesItems.map((show) => (
            <button
              key={show.id}
              type="button"
              data-testid={`desktop-season-show-${section.id}-${show.id}`}
              className={`desktop-season-show-btn ${show.id === activeShow?.id ? "is-active" : ""}`}
              onClick={() => setSelectedShowId(show.id)}
            >
              {show.title}
            </button>
          ))}
        </div>
      ) : null}

      {activeShow ? (
        <div
          className="desktop-season-hero"
          data-testid={`desktop-season-hero-${section.id}`}
          style={{ backgroundImage: `url(${heroArt})` }}
        >
          <div className="desktop-promo-scrim" />
          <div className="desktop-season-hero-body">
            <span className="desktop-season-badge">{section.headline || "FEATURED SERIES"}</span>
            <h3>{activeShow.title}</h3>
            {activeShow.synopsis ? <p>{activeShow.synopsis}</p> : null}
            <div className="desktop-vtb-ctas">
              <Link
                href={section.ctaHref || `/watch/${activeSeason.episodes[0]?.id ?? activeShow.id}`}
                className="desktop-btn-accent"
                data-testid={`desktop-season-cta-${section.id}`}
              >
                {section.ctaLabel || "WATCH S1 E01"}
              </Link>
              <Link href={`/title/${activeShow.slug}`} className="desktop-btn-ghost">
                MY LIST
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      <div className="desktop-season-tabs">
        {seasonTabs.map((tab, idx) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`desktop-season-tab-${section.id}-${idx}`}
            className={`desktop-season-tab ${idx === selectedSeasonIdx ? "is-active" : ""}`}
            onClick={() => setSelectedSeasonIdx(idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="desktop-card-rail-scroll">
        {activeSeason.episodes.map((ep, idx) => (
          <Link
            key={ep.id}
            href={`/title/${ep.slug}`}
            className="desktop-episode-card"
            data-testid={`desktop-episode-${section.id}-${ep.id}`}
          >
            <div className="desktop-episode-thumb">
              <img src={DesktopMockArtwork.stillFor(ep)} alt={ep.title} />
            </div>
            <div className="desktop-episode-meta">
              <span>S01 E{String(idx + 1).padStart(2, "0")}</span>
              <strong>{ep.title}</strong>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function DesktopTvTabs({
  section,
}: {
  section: ExperienceSectionDto;
}): JSX.Element | null {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const items = section.maxItems ? section.items.slice(0, section.maxItems) : section.items;
  if (items.length === 0) return null;
  const active = items[Math.min(selectedIdx, items.length - 1)]!;

  return (
    <section className="desktop-section-block" data-testid={`desktop-tv-tabs-${section.id}`}>
      {section.title ? <h2 className="desktop-section-heading">{section.title}</h2> : null}
      <div className="desktop-tag-chips">
        {items.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            data-testid={`desktop-tab-${section.id}-${idx}`}
            className={`desktop-tag-chip ${idx === selectedIdx ? "is-active" : ""}`}
            onClick={() => setSelectedIdx(idx)}
          >
            {item.title}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <DesktopTitleCard item={active} sectionId={section.id} landscape />
      </div>
    </section>
  );
}

export function DesktopUnsupportedSection({
  section,
}: {
  section: ExperienceSectionDto;
}): JSX.Element {
  return (
    <div
      className="desktop-unsupported-box"
      data-testid={`desktop-unsupported-${section.id}`}
    >
      Section unavailable
    </div>
  );
}
