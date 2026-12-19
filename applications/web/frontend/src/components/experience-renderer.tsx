"use client";

import type { JSX } from "react";
import { MainCardSlider, MainHeroBanner } from "@tongdontv/react-design-system";
import type { ExperienceSectionDto } from "@tongdontv/react-shared-models";
import { isHeroSection, isSliderSection } from "@/lib/experience-sections";

export interface ExperienceSectionRendererProps {
  section: ExperienceSectionDto;
  /** Leading page heroes fill the viewport; later heroes render as a framed banner. */
  fillViewport?: boolean;
}

/**
 * Consumer Web SDUI renderer: maps Admin-authored typed sections to reusable
 * design-system components. Hero and slider widgets are live; other widget
 * types render nothing here until their own component task lands (pages keep
 * their legacy rail/catalog fallbacks below).
 */
export function ExperienceSectionRenderer({
  section,
  fillViewport = false,
}: ExperienceSectionRendererProps): JSX.Element | null {
  if (isHeroSection(section)) {
    return <MainHeroBanner section={section} fillViewport={fillViewport} />;
  }
  if (isSliderSection(section)) {
    return <MainCardSlider section={section} />;
  }
  return null;
}
