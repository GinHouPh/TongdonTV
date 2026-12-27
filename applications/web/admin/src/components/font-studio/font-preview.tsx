"use client";

import { useMemo, type CSSProperties, type JSX } from "react";
import type { ExperienceSectionDto, TitleSummaryDto } from "@tongdontv/react-shared-models";
import { MainHeroBanner, TitleCard } from "@tongdontv/react-design-system";
import {
  DEVICE_PREVIEW_WIDTHS,
  HERO_PREVIEW_TYPES,
  SLIDER_PREVIEW_TYPES,
  getSampleTitles,
  type PreviewDevice,
} from "@/lib/font-studio/defaults";
import {
  hoverEffectClass,
  typographyConfigToCssText,
  typographyConfigToStyle,
} from "@/lib/font-studio/engine";
import type { FontStudioRoleId, TypographyLayer } from "@/lib/font-studio/types";

export type PreviewKind = "hero" | "slider" | "blocks";

export function previewKindForSection(section: Pick<ExperienceSectionDto, "type">): PreviewKind {
  if (HERO_PREVIEW_TYPES.has(section.type)) return "hero";
  if (SLIDER_PREVIEW_TYPES.has(section.type)) return "slider";
  return "blocks";
}

function findLayer(
  layers: readonly TypographyLayer[],
  id: FontStudioRoleId,
): TypographyLayer | undefined {
  return layers.find((layer) => layer.id === id);
}

/** Inline style for a layer (undefined when hidden so OTT defaults show). */
export function layerInlineStyle(
  layers: readonly TypographyLayer[],
  id: FontStudioRoleId,
): CSSProperties | undefined {
  const layer = findLayer(layers, id);
  if (!layer || !layer.visible) return undefined;
  return typographyConfigToStyle(layer.config);
}

export function layerHoverClass(
  layers: readonly TypographyLayer[],
  id: FontStudioRoleId,
): string {
  const layer = findLayer(layers, id);
  if (!layer || !layer.visible) return "";
  return hoverEffectClass(layer.config.hoverEffect);
}

function joinClasses(...values: Array<string | false | undefined>): string {
  return values.filter(Boolean).join(" ");
}

/** Selectors inside the shared OTT components that each typography role drives. */
export function ottRoleSelectors(
  kind: PreviewKind,
  scopeSelector: string,
): Partial<Record<FontStudioRoleId, string[]>> {
  if (kind === "hero") {
    return {
      eyebrow: [`${scopeSelector} .main-hero-banner__eyebrow`],
      sectionTitle: [`${scopeSelector} .main-hero-banner__headline`],
      sectionSubtitle: [`${scopeSelector} .main-hero-banner__subheadline`],
      badge: [`${scopeSelector} .main-hero-banner__pill`],
      ctaLabel: [`${scopeSelector} .main-hero-banner__cta`, `${scopeSelector} .main-hero-banner__info`],
    };
  }
  if (kind === "slider") {
    return {
      sectionTitle: [`${scopeSelector} .fs-ott-slider-title`],
      sectionSubtitle: [`${scopeSelector} .fs-ott-slider-sub`],
      cardTitle: [`${scopeSelector} .fs-ott-slider-card-title`],
      cardMeta: [`${scopeSelector} .fs-ott-slider-card-meta`],
    };
  }
  return {
    cardTitle: [`${scopeSelector} .td-title-card h3`],
    cardMeta: [`${scopeSelector} .td-title-card p`],
  };
}

/**
 * Generates scoped CSS that restyles the real OTT components
 * (`MainHeroBanner`, `MainCardSlider`, design-system `TitleCard`) using the
 * project layers, so the live preview reflects real component rendering.
 */
export function buildOttOverrideCss(
  layers: readonly TypographyLayer[],
  kind: PreviewKind,
): string {
  const scopeSelector = `.fs-preview[data-preview-kind="${kind}"]`;
  const selectors = ottRoleSelectors(kind, scopeSelector);
  const blocks: string[] = [];
  for (const layer of layers) {
    if (!layer.visible) continue;
    const roleSelectors = selectors[layer.id];
    if (!roleSelectors) continue;
    for (const selector of roleSelectors) {
      blocks.push(typographyConfigToCssText(layer.config, selector));
    }
  }
  return blocks.join("\n\n");
}

/** Ensures hero/slider components have content to render in the preview. */
export function withPreviewItems(section: ExperienceSectionDto): ExperienceSectionDto {
  if (section.items.length > 0) return section;
  return { ...section, items: getSampleTitles(6) };
}

function initialsFor(label: string): string {
  return label
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function typeLabel(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function CardArtwork({ title }: { title: TitleSummaryDto }): JSX.Element {
  return (
    <div className="fs-ott-card-art" aria-hidden="true" data-variant={title.type}>
      <span>{initialsFor(title.title)}</span>
    </div>
  );
}

interface BlocksPreviewProps {
  section: ExperienceSectionDto;
  layers: readonly TypographyLayer[];
}

/** Lowercase client metadata line, e.g. `movie · pg-13`. */
function sliderCardMeta(item: TitleSummaryDto): string {
  const type = item.type.trim().toLowerCase();
  const rating = item.maturityRating.trim().toLowerCase();
  return [type, rating].filter(Boolean).join(" · ");
}

/**
 * Font Studio preview for Main Card Slider / hero_carousel, matching the
 * client card rail (Flutter `_buildTitleRail(landscape: true)` and desktop
 * `_buildRailSection(landscape: true)`): dark canvas, centered section
 * heading and a horizontal rail of 16:9 cards with title + metadata beneath.
 * No hero backdrop, nav pills, CTA or active-slide stage.
 */
function SliderRailPreview({ section, layers }: BlocksPreviewProps): JSX.Element {
  const titleStyle = layerInlineStyle(layers, "sectionTitle");
  const subtitleStyle = layerInlineStyle(layers, "sectionSubtitle");
  const cardTitleStyle = layerInlineStyle(layers, "cardTitle");
  const cardMetaStyle = layerInlineStyle(layers, "cardMeta");
  const items = section.items.slice(0, 6);

  return (
    <div className="fs-ott-slider" data-fs-slider-rail>
      <header className="fs-ott-slider-head">
        <div className="fs-ott-slider-title-row">
          <h2
            data-fs-layer="sectionTitle"
            className={joinClasses("fs-ott-slider-title", layerHoverClass(layers, "sectionTitle"))}
            style={titleStyle}
          >
            {section.title || "Untitled Section"}
          </h2>
        </div>
        {section.subheadline ? (
          <div className="fs-ott-slider-sub-row">
            <p
              data-fs-layer="sectionSubtitle"
              className={joinClasses("fs-ott-slider-sub", layerHoverClass(layers, "sectionSubtitle"))}
              style={subtitleStyle}
            >
              {section.subheadline}
            </p>
          </div>
        ) : null}
      </header>
      <div
        className="fs-ott-slider-rail"
        role="list"
        aria-label={`${section.title || "Section"} cards`}
      >
        {items.map((item) => (
          <div className="fs-ott-slider-card" key={item.id} role="listitem">
            <div className="fs-ott-slider-art">
              <CardArtwork title={item} />
            </div>
            <h3
              data-fs-layer="cardTitle"
              className={joinClasses("fs-ott-slider-card-title", layerHoverClass(layers, "cardTitle"))}
              style={cardTitleStyle}
            >
              {item.title}
            </h3>
            <p
              data-fs-layer="cardMeta"
              className={joinClasses("fs-ott-slider-card-meta", layerHoverClass(layers, "cardMeta"))}
              style={cardMetaStyle}
            >
              {sliderCardMeta(item)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function BlocksPreview({ section, layers }: BlocksPreviewProps): JSX.Element {
  const titleStyle = layerInlineStyle(layers, "sectionTitle");
  const subtitleStyle = layerInlineStyle(layers, "sectionSubtitle");
  const eyebrowStyle = layerInlineStyle(layers, "eyebrow");
  const cardTitleStyle = layerInlineStyle(layers, "cardTitle");
  const cardMetaStyle = layerInlineStyle(layers, "cardMeta");
  const badgeStyle = layerInlineStyle(layers, "badge");
  const ctaStyle = layerInlineStyle(layers, "ctaLabel");
  const footerStyle = layerInlineStyle(layers, "footerText");

  const isGrid = section.type === "collection_grid";
  const isGenre = section.type === "genre_tag_widget" || section.type === "category_filter_bar";
  const isPersons = section.type === "persons_card_rail";
  const isLive = section.type === "live_tv_guide";
  const isTopTen = section.type === "top_ten_slider";
  const isResume = section.type === "continue_watching";

  const genres = section.genres?.length ? section.genres : ["Action", "Drama", "Sci-Fi", "Comedy"];
  const tags = section.tags?.length ? section.tags : ["Trending", "New"];
  const persons = section.persons?.length
    ? section.persons
    : [
        { name: "Maya Lin", role: "Director" },
        { name: "Jonas Reed", role: "Lead Actor" },
        { name: "Aria Cole", role: "Composer" },
        { name: "Theo Grant", role: "Cinematographer" },
      ];
  const channels = [
    { name: "Tongdon News", number: "2", now: "Live Bulletin · 9:00 PM" },
    { name: "Tongdon Cinema", number: "3", now: "Harbour Film · 8:30 PM" },
    { name: "Tongdon Drama", number: "5", now: "Neon Meridian S2 E4" },
    { name: "Tongdon Sports", number: "7", now: "Matchday Live" },
  ];

  return (
    <div className="fs-ott-blocks">
      <header className="fs-ott-blocks-head">
        <div className="fs-ott-blocks-titles">
          <span
            data-fs-layer="eyebrow"
            className={joinClasses("fs-ott-eyebrow", layerHoverClass(layers, "eyebrow"))}
            style={eyebrowStyle}
          >
            Featured Collection
          </span>
          <h3
            data-fs-layer="sectionTitle"
            className={joinClasses("fs-ott-heading", layerHoverClass(layers, "sectionTitle"))}
            style={titleStyle}
          >
            {section.title || "Untitled Section"}
          </h3>
          <p
            data-fs-layer="sectionSubtitle"
            className={joinClasses("fs-ott-sub", layerHoverClass(layers, "sectionSubtitle"))}
            style={subtitleStyle}
          >
            {section.subheadline || "Handpicked stories updated for this week's lineup."}
          </p>
        </div>
        <span
          data-fs-layer="ctaLabel"
          className={joinClasses("fs-ott-seeall", layerHoverClass(layers, "ctaLabel"))}
          style={ctaStyle}
        >
          See All
        </span>
      </header>

      {isGenre ? (
        <div className="fs-ott-chips">
          {genres.map((genre) => (
            <span
              key={genre}
              data-fs-layer="badge"
              className={joinClasses("fs-ott-chip", layerHoverClass(layers, "badge"))}
              style={badgeStyle}
            >
              {genre}
            </span>
          ))}
          {tags.map((tag) => (
            <span
              key={tag}
              data-fs-layer="badge"
              className={joinClasses("fs-ott-chip fs-ott-chip--tag", layerHoverClass(layers, "badge"))}
              style={badgeStyle}
            >
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      {isPersons ? (
        <div className="fs-ott-persons">
          {persons.slice(0, 5).map((person) => (
            <div className="fs-ott-person" key={person.name}>
              <div className="fs-ott-person-avatar" aria-hidden="true">
                {initialsFor(person.name)}
              </div>
              <span
                data-fs-layer="cardTitle"
                className={joinClasses("fs-ott-person-name", layerHoverClass(layers, "cardTitle"))}
                style={cardTitleStyle}
              >
                {person.name}
              </span>
              <span
                data-fs-layer="cardMeta"
                className={joinClasses("fs-ott-person-role", layerHoverClass(layers, "cardMeta"))}
                style={cardMetaStyle}
              >
                {person.role ?? "Cast"}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {isLive ? (
        <div className="fs-ott-channels">
          {channels.map((channel) => (
            <div className="fs-ott-channel" key={channel.number}>
              <span
                data-fs-layer="badge"
                className={joinClasses("fs-ott-channel-num", layerHoverClass(layers, "badge"))}
                style={badgeStyle}
              >
                CH {channel.number}
              </span>
              <span
                data-fs-layer="cardTitle"
                className={joinClasses("fs-ott-channel-name", layerHoverClass(layers, "cardTitle"))}
                style={cardTitleStyle}
              >
                {channel.name}
              </span>
              <span
                data-fs-layer="cardMeta"
                className={joinClasses("fs-ott-channel-now", layerHoverClass(layers, "cardMeta"))}
                style={cardMetaStyle}
              >
                {channel.now}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {!isGenre && !isPersons && !isLive ? (
        <div
          className={joinClasses(
            "fs-ott-cards",
            isGrid ? "fs-ott-cards--grid" : "fs-ott-cards--rail",
          )}
        >
          {section.items.slice(0, isGrid ? 6 : 5).map((item, index) => (
            <div className="fs-ott-card" key={item.id}>
              <div className="fs-ott-card-poster">
                <CardArtwork title={item} />
                {isTopTen ? (
                  <span
                    data-fs-layer="badge"
                    className={joinClasses("fs-ott-rank", layerHoverClass(layers, "badge"))}
                    style={badgeStyle}
                  >
                    #{index + 1}
                  </span>
                ) : null}
                {isResume ? (
                  <span className="fs-ott-progress" aria-hidden="true">
                    <span style={{ width: `${72 - index * 11}%` }} />
                  </span>
                ) : null}
              </div>
              <div className="fs-ott-card-body">
                <h4
                  data-fs-layer="cardTitle"
                  className={joinClasses("fs-ott-card-title", layerHoverClass(layers, "cardTitle"))}
                  style={cardTitleStyle}
                >
                  {item.title}
                </h4>
                <p
                  data-fs-layer="cardMeta"
                  className={joinClasses("fs-ott-card-meta", layerHoverClass(layers, "cardMeta"))}
                  style={cardMetaStyle}
                >
                  {typeLabel(item.type)} · {item.maturityRating} ·{" "}
                  {(item.genres && item.genres[0]) || "Featured"}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <footer className="fs-ott-blocks-footer">
        <p
          data-fs-layer="footerText"
          className={joinClasses("fs-ott-footer-line", layerHoverClass(layers, "footerText"))}
          style={footerStyle}
        >
          © 2026 TongdonTV. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

/** Optional real design-system TitleCard grid used by card-driven section types. */
function TitleCardRailPreview({ section }: BlocksPreviewProps): JSX.Element | null {
  const wantsTitleCards =
    section.type === "collection_rail" ||
    section.type === "collection_grid" ||
    section.type === "tvshow_season" ||
    section.type === "tvshow_tab" ||
    section.type === "continue_watching" ||
    section.type === "top_ten_slider";
  if (!wantsTitleCards) return null;
  const variant = section.type === "collection_grid" ? "poster" : section.cardStyle === "portrait" ? "poster" : "landscape";
  return (
    <div className="fs-ott-titlecards" data-variant={variant} aria-hidden="true">
      {section.items.slice(0, 3).map((item) => (
        <TitleCard key={`td-${item.id}`} title={item} variant={variant === "landscape" ? "landscape" : "poster"} />
      ))}
    </div>
  );
}

export interface FontStudioPreviewProps {
  section: ExperienceSectionDto;
  layers: readonly TypographyLayer[];
  device: PreviewDevice;
}

/**
 * Live OTT section preview. Hero types render the shared `MainHeroBanner`;
 * slider types render the client-style card rail (`SliderRailPreview`); other
 * section types use an OTT-style block built from the same section DTO, plus
 * design-system `TitleCard` cards.
 */
export function FontStudioPreview({
  section,
  layers,
  device,
}: FontStudioPreviewProps): JSX.Element {
  const kind = previewKindForSection(section);
  const width = DEVICE_PREVIEW_WIDTHS[device];
  const prepared = useMemo(() => withPreviewItems(section), [section]);
  const overrideCss = useMemo(() => buildOttOverrideCss(layers, kind), [layers, kind]);

  return (
    <div className="fs-preview-shell" data-device={device}>
      <div
        className={`fs-preview fs-preview--${kind}`}
        data-preview-kind={kind}
        data-preview-device={device}
        style={{ width: `min(100%, ${width}px)` }}
      >
        <style>{overrideCss}</style>
        {kind === "hero" ? <MainHeroBanner section={prepared} fillViewport={false} /> : null}
        {kind === "slider" ? <SliderRailPreview section={prepared} layers={layers} /> : null}
        {kind === "blocks" ? (
          <>
            <BlocksPreview section={prepared} layers={layers} />
            <TitleCardRailPreview section={prepared} layers={layers} />
          </>
        ) : null}
      </div>
      <CanvasLayerStrip layers={layers} />
    </div>
  );
}

/** Shows every visible layer with its live typography below the section. */
export function CanvasLayerStrip({ layers }: { layers: readonly TypographyLayer[] }): JSX.Element {
  const visible = layers.filter((layer) => layer.visible);
  return (
    <div className="fs-canvas-strip" aria-label="All layers preview">
      <p className="fs-canvas-strip-title">All layers on dark canvas</p>
      {visible.length === 0 ? (
        <p className="fs-canvas-empty">All layers are hidden. Enable a layer to preview its typography.</p>
      ) : (
        <div className="fs-canvas-grid">
          {visible.map((layer) => (
            <div className="fs-canvas-item" key={layer.id} data-canvas-layer={layer.id}>
              <span className="fs-canvas-role">{layer.label}</span>
              <span
                className={joinClasses("fs-canvas-sample", hoverEffectClass(layer.config.hoverEffect))}
                style={typographyConfigToStyle(layer.config)}
              >
                {layer.sampleText || layer.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
