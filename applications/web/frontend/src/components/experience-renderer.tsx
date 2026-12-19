"use client";

import type { JSX } from "react";
import { MainHeroBanner } from "@tongdontv/react-design-system";
import type { ExperienceSectionDto } from "@tongdontv/react-shared-models";
import { isHeroSection } from "@/lib/experience-sections";

export interface ExperienceSectionRendererProps {
  section: ExperienceSectionDto;
  /** Leading page heroes fill the viewport; later heroes render as a framed banner. */
  fillViewport?: boolean;
}

/**
 * Consumer Web SDUI renderer: maps Admin-authored typed sections to reusable
 * design-system components. Hero widgets are live; other widget types render
 * nothing here until their own component task lands (pages keep their legacy
 * rail/catalog fallbacks below).
 */
export function ExperienceSectionRenderer({
  section,
  fillViewport = false,
}: ExperienceSectionRendererProps): JSX.Element | null {
  if (isHeroSection(section)) {
    return <MainHeroBanner section={section} fillViewport={fillViewport} />;
  }
  return null;
}
