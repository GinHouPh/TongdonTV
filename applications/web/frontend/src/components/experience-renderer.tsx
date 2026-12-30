"use client";

import type { JSX } from "react";
import type {
  ContinueWatchingItemDto,
  ExperienceSectionDto,
} from "@tongdontv/react-shared-models";
import { MainCardSlider, MainHeroBanner } from "@tongdontv/react-design-system";
import { isHeroSection, isSliderSection } from "@/lib/experience-sections";
import {
  DesktopCardRail,
  DesktopCollectionGrid,
  DesktopGenreTags,
  DesktopPersonsRail,
  DesktopPromoBanner,
  DesktopTvSeasonSelector,
  DesktopTvTabs,
  DesktopUnsupportedSection,
  DesktopVerticalThumbnailBanner,
} from "@/components/desktop-renderers";

export interface ExperienceSectionRendererProps {
  section: ExperienceSectionDto;
  fillViewport?: boolean;
  continueWatching?: ContinueWatchingItemDto[];
  onSelectGenre?: (tag: string) => void;
}

export function ExperienceSectionRenderer({
  section,
  fillViewport = false,
  continueWatching = [],
  onSelectGenre,
}: ExperienceSectionRendererProps): JSX.Element | null {
  if (isHeroSection(section)) {
    return <MainHeroBanner section={section} fillViewport={fillViewport} />;
  }
  if (isSliderSection(section)) {
    return <MainCardSlider section={section} />;
  }

  switch (section.type) {
    case "simple_banner":
    case "promo_banner":
      return <DesktopPromoBanner section={section} fillViewport={fillViewport} />;
    case "vertical_thumbnail_banner":
      return <DesktopVerticalThumbnailBanner section={section} />;
    case "collection_rail":
      return (
        <DesktopCardRail
          section={section}
          landscape={section.cardStyle === "landscape_16_9"}
        />
      );
    case "top_ten_slider":
      return <DesktopCardRail section={section} ranked />;
    case "continue_watching":
      return (
        <DesktopCardRail
          section={section}
          allowSeeMore={false}
          continueWatching={continueWatching}
        />
      );
    case "collection_grid":
      return <DesktopCollectionGrid section={section} />;
    case "genre_tag_widget":
    case "category_filter_bar":
      return <DesktopGenreTags section={section} onSelectGenre={onSelectGenre} />;
    case "persons_card_rail":
      return <DesktopPersonsRail section={section} />;
    case "tvshow_season":
      return <DesktopTvSeasonSelector section={section} />;
    case "tvshow_tab":
      return <DesktopTvTabs section={section} />;
    default:
      return <DesktopUnsupportedSection section={section} />;
  }
}
