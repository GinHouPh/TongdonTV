"use client";

import type { JSX } from "react";
import type { ExperienceSectionDto, TitleSummaryDto } from "@tongdontv/react-shared-models";
import { hashPaletteForId } from "./theme-engine.js";

export interface MainHeroBannerProps {
  section: ExperienceSectionDto;
  /** Leading page heroes fill the viewport behind the header; later heroes render as a framed banner. */
  fillViewport?: boolean;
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
 * Reusable App Experience "Main Hero Banner" (`main_banner` / legacy `hero_banner`).
 * Mirrors the Flutter Desktop `_DesktopHeroBanner` semantics: Admin headline/subheadline
 * win, then the first bound title; artwork falls back to a deterministic gradient.
 */
export function MainHeroBanner({
  section,
  fillViewport = false,
  onCtaSelected,
  onTitleSelected,
}: MainHeroBannerProps): JSX.Element {
  const firstItem = section.items.length > 0 ? section.items[0]! : undefined;
  const headline =
    section.headline && section.headline.trim().length > 0
      ? section.headline
      : (firstItem?.title ?? section.title);
  const subheadline = section.subheadline ?? firstItem?.synopsis;
  const artworkUrl = section.artworkUrl && section.artworkUrl.trim().length > 0 ? section.artworkUrl : undefined;
  const showEyebrow =
    section.title.trim().length > 0 && section.title.toLowerCase() !== headline.toLowerCase();

  const ctaHref =
    section.ctaHref && section.ctaHref.trim().length > 0
      ? section.ctaHref
      : firstItem
        ? `/watch/${firstItem.id}`
        : undefined;
  const ctaLabel =
    section.ctaLabel && section.ctaLabel.trim().length > 0
      ? section.ctaLabel
      : firstItem
        ? `Watch ${firstItem.title}`
        : undefined;

  const infoHref = firstItem ? `/title/${firstItem.slug}` : undefined;

  function handleCtaClick(href: string): void {
    onCtaSelected?.(href);
  }

  return (
    <section
      data-testid="main-hero-banner"
      data-fill-viewport={fillViewport ? "true" : "false"}
      data-section-type={section.type}
      aria-label={section.title || headline}
      className={`main-hero-banner${fillViewport ? " main-hero-banner--fill" : ""}`}
    >
      <div className="main-hero-banner__backdrop" aria-hidden="true">
        {artworkUrl ? (
          <img
            data-testid="main-hero-artwork"
            src={artworkUrl}
            alt=""
            className="main-hero-banner__artwork"
          />
        ) : (
          <div
            data-testid="main-hero-placeholder"
            className="main-hero-banner__placeholder"
            style={{ background: hashPaletteForId(section.id || headline) }}
          >
            <span className="main-hero-banner__initials">{initialsFor(headline)}</span>
          </div>
        )}
        <div className="main-hero-banner__scrim" />
      </div>

      <div className="main-hero-banner__content">
        {showEyebrow ? <p className="main-hero-banner__eyebrow">{section.title.toUpperCase()}</p> : null}
        <h2 className="main-hero-banner__headline">{headline}</h2>
        {firstItem ? (
          <div className="main-hero-banner__meta">
            <span className="main-hero-banner__pill">{typeLabel(firstItem.type)}</span>
            {firstItem.maturityRating.trim().length > 0 ? (
              <span className="main-hero-banner__pill">{firstItem.maturityRating.toUpperCase()}</span>
            ) : null}
          </div>
        ) : null}
        {subheadline && subheadline.trim().length > 0 ? (
          <p className="main-hero-banner__subheadline">{subheadline}</p>
        ) : null}
        {ctaLabel && ctaHref ? (
          <div className="main-hero-banner__actions">
            <a
              className="main-hero-banner__cta"
              href={ctaHref}
              onClick={onCtaSelected ? () => handleCtaClick(ctaHref) : undefined}
            >
              <span aria-hidden="true">▶</span> {ctaLabel}
            </a>
            {infoHref ? (
              <a
                className="main-hero-banner__info"
                href={infoHref}
                onClick={onTitleSelected && firstItem ? () => onTitleSelected(firstItem) : undefined}
              >
                <span aria-hidden="true">ⓘ</span> More Info
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
