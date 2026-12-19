import type { ExperienceSectionDto, HomeExperienceDto } from "@tongdontv/react-shared-models";

export const HERO_SECTION_TYPES: ReadonlySet<ExperienceSectionDto["type"]> = new Set([
  "main_banner",
  "hero_banner",
]);

export function isHeroSection(section: ExperienceSectionDto): boolean {
  return HERO_SECTION_TYPES.has(section.type);
}

export const SLIDER_SECTION_TYPES: ReadonlySet<ExperienceSectionDto["type"]> = new Set([
  "main_card_slider",
  "hero_carousel",
]);

export function isSliderSection(section: ExperienceSectionDto): boolean {
  return SLIDER_SECTION_TYPES.has(section.type);
}

/**
 * Resolve the Admin-authored hero for a page: the first `main_banner`/`hero_banner`
 * section, otherwise a synthesized hero from the legacy `hero.titleId` fallback
 * (matched against any hydrated section item, mirroring the backend rollout).
 */
export function resolveHeroSection(experience: HomeExperienceDto): ExperienceSectionDto | null {
  const sections = experience.sections ?? [];
  const heroSection = sections.find(isHeroSection);
  if (heroSection) return heroSection;

  const legacyTitleId =
    experience.hero && typeof experience.hero === "object" && "titleId" in experience.hero
      ? String((experience.hero as { titleId?: unknown }).titleId ?? "")
      : "";
  if (!legacyTitleId) return null;

  for (const section of sections) {
    const item = section.items.find((candidate) => candidate.id === legacyTitleId);
    if (item) {
      return {
        id: `legacy-hero-${section.id}`,
        type: "hero_banner",
        title: "Featured Hero",
        titleIds: [legacyTitleId],
        items: [item],
      };
    }
  }

  return null;
}
