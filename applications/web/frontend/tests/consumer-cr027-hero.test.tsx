import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import type { ExperienceSectionDto, HomeExperienceDto } from "@tongdontv/react-shared-models";
import { ExperienceSectionRenderer } from "@/components/experience-renderer";
import { resolveHeroSection } from "@/lib/experience-sections";

afterEach(() => {
  cleanup();
});

const HERO_SECTION: ExperienceSectionDto = {
  id: "11111111-1111-4111-8111-111111111111",
  type: "main_banner",
  title: "Featured Hero Banner",
  headline: "Stellar Drift",
  subheadline: "A deep-space salvage crew races a dying star.",
  ctaLabel: "Watch Now",
  ctaHref: "/watch/11111111-1111-4111-8111-111111111111",
  items: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      slug: "stellar-drift",
      type: "movie" as const,
      title: "Stellar Drift",
      synopsis: "A deep-space salvage crew races a dying star.",
      maturityRating: "pg13",
    },
  ],
};

describe("TASK-089 CR-027 Consumer Web Main Hero Banner SDUI rendering", () => {
  it("resolves the Admin main_banner section as the hero and renders it with axe-clean markup", async () => {
    const experience: HomeExperienceDto = {
      hero: null,
      sections: [HERO_SECTION],
      rails: [],
    };

    const hero = resolveHeroSection(experience);
    expect(hero?.type).toBe("main_banner");

    const { container } = render(<ExperienceSectionRenderer section={hero!} />);
    expect(screen.getByRole("heading", { name: "Stellar Drift" })).toBeInTheDocument();
    expect(screen.getByText("A deep-space salvage crew races a dying star.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Watch Now/ })).toHaveAttribute(
      "href",
      "/watch/11111111-1111-4111-8111-111111111111",
    );
    expect(screen.getByRole("link", { name: /More Info/ })).toHaveAttribute(
      "href",
      "/title/stellar-drift",
    );

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("treats legacy hero_banner sections the same as main_banner", () => {
    const experience: HomeExperienceDto = {
      hero: null,
      sections: [{ ...HERO_SECTION, id: "sec-legacy", type: "hero_banner" }],
      rails: [],
    };
    expect(resolveHeroSection(experience)?.type).toBe("hero_banner");
  });

  it("synthesizes a hero section from the legacy hero.titleId fallback when no hero section exists", async () => {
    const experience: HomeExperienceDto = {
      hero: { titleId: "t-legacy-1" },
      sections: [
        {
          id: "sec-rail",
          type: "collection_rail",
          title: "Trending Now",
          items: [
            {
              id: "t-legacy-1",
              slug: "legacy-hit",
              type: "movie" as const,
              title: "Legacy Hit",
              synopsis: "Published before sections existed.",
              maturityRating: "pg13",
            },
          ],
        },
      ],
      rails: [],
    };

    const hero = resolveHeroSection(experience);
    expect(hero).not.toBeNull();
    expect(hero?.type).toBe("hero_banner");
    expect(hero?.items[0]?.title).toBe("Legacy Hit");

    const { container } = render(<ExperienceSectionRenderer section={hero!} />);
    expect(screen.getByRole("heading", { name: "Legacy Hit" })).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("returns null hero and renders nothing for non-hero sections until their widget lands", () => {
    const rail: ExperienceSectionDto = {
      id: "sec-rail-2",
      type: "collection_rail",
      title: "Trending Now",
      items: [],
    };
    expect(resolveHeroSection({ hero: null, sections: [rail], rails: [] })).toBeNull();

    const { container } = render(<ExperienceSectionRenderer section={rail} />);
    expect(container.firstChild).toBeNull();
  });
});
