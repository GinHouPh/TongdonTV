"use client";

import { useEffect, useRef, useState, type JSX, type KeyboardEvent } from "react";
import type { ExperienceSectionDto, TitleSummaryDto } from "@tongdontv/react-shared-models";
import { hashPaletteForId } from "./theme-engine.js";

export interface MainCardSliderProps {
  section: ExperienceSectionDto;
  onCtaSelected?: (href: string) => void;
  onTitleSelected?: (title: TitleSummaryDto) => void;
}

function typeLabel(raw: string): string {
  const value = raw.trim();
  if (value.length === 0) return "";
  return `${value.charAt(0).toUpperCase()}${value.slice(1).toLowerCase()}`;
}

function initialsFor(title: string): string {
  return title
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

/**
 * Reusable App Experience "Main Card Slider" (`main_card_slider` / legacy `hero_carousel`).
 * Landscape carousel: the active slide carries hero-style copy (Admin overrides win,
 * then the bound title), with a thumbnail strip for direct selection.
 */
export function MainCardSlider({
  section,
  onCtaSelected,
  onTitleSelected,
}: MainCardSliderProps): JSX.Element {
  const slides =
    section.maxItems && section.maxItems > 0 ? section.items.slice(0, section.maxItems) : section.items;
  const [activeIndex, setActiveIndex] = useState(0);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setActiveIndex(0);
  }, [section.id, slides.length]);

  const safeIndex = slides.length === 0 ? 0 : Math.min(activeIndex, slides.length - 1);
  const active = slides[safeIndex];

  function goTo(index: number): void {
    if (slides.length === 0) return;
    const next = ((index % slides.length) + slides.length) % slides.length;
    setActiveIndex(next);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>): void {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(safeIndex + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(safeIndex - 1);
    }
  }

  function handleThumbKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const next = event.key === "ArrowRight" ? index + 1 : index - 1;
      goTo(next);
      const wrapped = ((next % slides.length) + slides.length) % slides.length;
      thumbRefs.current[wrapped]?.focus();
    }
  }

  if (!active) {
    return (
      <section
        data-testid="main-card-slider"
        data-section-type={section.type}
        aria-label={section.title}
        className="main-card-slider main-card-slider--empty"
      >
        <h2 className="main-card-slider__title">{section.title}</h2>
        <p className="main-card-slider__empty">No slides available yet.</p>
      </section>
    );
  }

  const headline =
    section.headline && section.headline.trim().length > 0 ? section.headline : active.title;
  const subheadline = section.subheadline ?? active.synopsis;
  const artworkUrl =
    section.artworkUrl && section.artworkUrl.trim().length > 0 ? section.artworkUrl : undefined;
  const ctaHref =
    section.ctaHref && section.ctaHref.trim().length > 0 ? section.ctaHref : `/watch/${active.id}`;
  const ctaLabel =
    section.ctaLabel && section.ctaLabel.trim().length > 0 ? section.ctaLabel : `Watch ${active.title}`;

  return (
    <section
      data-testid="main-card-slider"
      data-section-type={section.type}
      aria-label={section.title}
      className="main-card-slider"
      onKeyDown={handleKeyDown}
    >
      <div className="main-card-slider__head">
        <h2 className="main-card-slider__title">{section.title}</h2>
        <div className="main-card-slider__head-actions" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {section.showViewAll ? (
            onCtaSelected ? (
              <button
                type="button"
                className="main-card-slider__view-all"
                data-testid="main-card-slider-view-all"
                onClick={() => onCtaSelected(section.viewAllHref?.trim() || "/browse")}
              >
                {section.viewAllLabel?.trim() || "View all"}
              </button>
            ) : (
              <a
                className="main-card-slider__view-all"
                data-testid="main-card-slider-view-all"
                href={section.viewAllHref?.trim() || "/browse"}
              >
                {section.viewAllLabel?.trim() || "View all"}
              </a>
            )
          ) : null}
          {slides.length > 1 ? (
            <div className="main-card-slider__nav">
              <button
                type="button"
                className="main-card-slider__nav-btn"
                aria-label="Previous slide"
                onClick={() => goTo(safeIndex - 1)}
              >
                ‹
              </button>
              <span className="main-card-slider__counter" aria-live="polite">
                {(safeIndex + 1).toString()} / {slides.length.toString()}
              </span>
              <button
                type="button"
                className="main-card-slider__nav-btn"
                aria-label="Next slide"
                onClick={() => goTo(safeIndex + 1)}
              >
                ›
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div
        role="tabpanel"
        aria-label={active.title}
        data-testid="main-card-active"
        className="main-card-slider__stage"
      >
        <div className="main-card-slider__backdrop" aria-hidden="true">
          {artworkUrl ? (
            <img
              data-testid="main-card-artwork"
              src={artworkUrl}
              alt=""
              className="main-card-slider__artwork"
            />
          ) : (
            <div
              data-testid="main-card-placeholder"
              data-slide-id={active.id}
              className="main-card-slider__placeholder"
              style={{ background: hashPaletteForId(active.id) }}
            >
              <span className="main-card-slider__initials">{initialsFor(active.title)}</span>
            </div>
          )}
          <div className="main-card-slider__scrim" />
        </div>

        <div className="main-card-slider__content">
          <h3 className="main-card-slider__headline">{headline}</h3>
          <div className="main-card-slider__meta">
            <span className="main-card-slider__pill">{typeLabel(active.type)}</span>
            {active.maturityRating.trim().length > 0 ? (
              <span className="main-card-slider__pill">{active.maturityRating.toUpperCase()}</span>
            ) : null}
          </div>
          {subheadline && subheadline.trim().length > 0 ? (
            <p className="main-card-slider__subheadline">{subheadline}</p>
          ) : null}
          <div className="main-card-slider__actions">
            <a
              className="main-card-slider__cta"
              href={ctaHref}
              onClick={onCtaSelected ? () => onCtaSelected(ctaHref) : undefined}
            >
              <span aria-hidden="true">▶</span> {ctaLabel}
            </a>
            <a
              className="main-card-slider__info"
              href={`/title/${active.slug}`}
              onClick={onTitleSelected ? () => onTitleSelected(active) : undefined}
            >
              <span aria-hidden="true">ⓘ</span> More Info
            </a>
          </div>
        </div>
      </div>

      {slides.length > 1 ? (
        <div className="main-card-slider__thumbs" role="tablist" aria-label={`${section.title} slides`}>
          {slides.map((item, index) => {
            const selected = index === safeIndex;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  thumbRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`main-card-thumb-${section.id}-${item.id}`}
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                className={`main-card-slider__thumb${selected ? " is-active" : ""}`}
                onClick={() => goTo(index)}
                onKeyDown={(event) => handleThumbKeyDown(event, index)}
              >
                <span className="main-card-slider__thumb-art" aria-hidden="true">
                  <span
                    className="main-card-slider__thumb-bg"
                    style={{ background: hashPaletteForId(item.id) }}
                  />
                  <span className="main-card-slider__thumb-initials">{initialsFor(item.title)}</span>
                </span>
                <span className="main-card-slider__thumb-label">{item.title}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
