import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import type { ExperienceSectionDto } from "@tongdontv/react-shared-models";
import { ExperienceSectionRenderer } from "@/components/experience-renderer";
import { isSliderSection } from "@/lib/experience-sections";

afterEach(() => {
  cleanup();
});

const SLIDER: ExperienceSectionDto = {
  id: "sec-slider-web",
  type: "main_card_slider",
  title: "Main Card Slider",
  items: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      slug: "stellar-drift",
      type: "movie" as const,
      title: "Stellar Drift",
      synopsis: "A deep-space salvage crew races a dying star.",
      maturityRating: "pg13",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      slug: "orbit-zero",
      type: "series" as const,
      title: "Orbit Zero",
      synopsis: "Station crew holds the line.",
      maturityRating: "pg",
    },
  ],
};

describe("TASK-090 CR-028 Consumer Web Main Card Slider SDUI rendering", () => {
  it("renders main_card_slider sections through the slider component, axe-clean", async () => {
    expect(isSliderSection(SLIDER)).toBe(true);

    const { container } = render(<ExperienceSectionRenderer section={SLIDER} />);
    expect(screen.getByRole("heading", { name: "Stellar Drift" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Orbit Zero/ }));
    expect(screen.getByRole("heading", { name: "Orbit Zero" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Watch Orbit Zero/ })).toHaveAttribute(
      "href",
      "/watch/22222222-2222-4222-8222-222222222222",
    );

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("treats legacy hero_carousel sections the same as main_card_slider", async () => {
    const legacy: ExperienceSectionDto = { ...SLIDER, id: "sec-legacy-slider", type: "hero_carousel" };
    expect(isSliderSection(legacy)).toBe(true);

    const { container } = render(<ExperienceSectionRenderer section={legacy} />);
    expect(screen.getByRole("heading", { name: "Stellar Drift" })).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("still renders hero sections (TASK-089 regression) and nothing for unbuilt widget types", () => {
    const hero: ExperienceSectionDto = {
      id: "sec-hero-regression",
      type: "main_banner",
      title: "Featured Hero Banner",
      headline: "Stellar Drift",
      items: SLIDER.items,
    };
    const { unmount } = render(<ExperienceSectionRenderer section={hero} />);
    expect(screen.getByRole("heading", { name: "Stellar Drift" })).toBeInTheDocument();
    unmount();

    const rail: ExperienceSectionDto = {
      id: "sec-rail-notyet",
      type: "collection_rail",
      title: "Trending Now",
      items: [],
    };
    const { container } = render(<ExperienceSectionRenderer section={rail} />);
    expect(container.firstChild).toBeNull();
  });
});
