import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExperienceSectionDto } from "@tongdontv/react-shared-models";
import { MainCardSlider } from "./index.js";

afterEach(() => {
  cleanup();
});

const SLIDER: ExperienceSectionDto = {
  id: "sec-slider-1",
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
    {
      id: "33333333-3333-4333-8333-333333333333",
      slug: "solar-forge",
      type: "movie" as const,
      title: "Solar Forge",
      synopsis: "One smith. One dying sun.",
      maturityRating: "pg13",
    },
  ],
};

describe("MainCardSlider (CR-028)", () => {
  it("renders the first slide as active with headline, pills, synopsis and contextual CTA, axe-clean", async () => {
    const { container } = render(<MainCardSlider section={SLIDER} />);

    expect(screen.getByRole("heading", { name: "Stellar Drift" })).toBeInTheDocument();
    expect(screen.getByText("A deep-space salvage crew races a dying star.")).toBeInTheDocument();
    expect(screen.getByText("Movie")).toBeInTheDocument();
    expect(screen.getByText("PG13")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Watch Stellar Drift/ })).toHaveAttribute(
      "href",
      "/watch/11111111-1111-4111-8111-111111111111",
    );
    expect(screen.getByRole("link", { name: /More Info/ })).toHaveAttribute(
      "href",
      "/title/stellar-drift",
    );

    const thumbs = screen.getAllByRole("tab");
    expect(thumbs).toHaveLength(3);
    expect(thumbs[0]).toHaveAttribute("aria-selected", "true");

    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveAttribute("aria-label", "Stellar Drift");

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("switches slides via thumbnails, next/prev buttons and arrow keys", async () => {
    const { container } = render(<MainCardSlider section={SLIDER} />);

    fireEvent.click(screen.getByRole("tab", { name: /Orbit Zero/ }));
    expect(screen.getByRole("heading", { name: "Orbit Zero" })).toBeInTheDocument();
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-label", "Orbit Zero");

    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
    expect(screen.getByRole("heading", { name: "Solar Forge" })).toBeInTheDocument();

    // Next wraps to the first slide.
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
    expect(screen.getByRole("heading", { name: "Stellar Drift" })).toBeInTheDocument();

    // Previous wraps backwards to the last slide.
    fireEvent.click(screen.getByRole("button", { name: "Previous slide" }));
    expect(screen.getByRole("heading", { name: "Solar Forge" })).toBeInTheDocument();

    const slider = container.querySelector("[data-testid='main-card-slider']");
    fireEvent.keyDown(slider!, { key: "ArrowRight" });
    expect(screen.getByRole("heading", { name: "Stellar Drift" })).toBeInTheDocument();
    fireEvent.keyDown(slider!, { key: "ArrowLeft" });
    expect(screen.getByRole("heading", { name: "Solar Forge" })).toBeInTheDocument();
  });

  it("caps slides at maxItems and honors Admin CTA/artwork overrides on the active slide", async () => {
    const section: ExperienceSectionDto = {
      ...SLIDER,
      maxItems: 2,
      headline: "Featured Premiere",
      subheadline: "Included with your plan",
      ctaLabel: "Watch Now",
      ctaHref: "/watch/premiere",
      artworkUrl: "https://cdn.example/artwork/premiere.jpg",
    };
    const { container } = render(<MainCardSlider section={section} />);

    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Featured Premiere" })).toBeInTheDocument();
    expect(screen.getByText("Included with your plan")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Watch Now/ })).toHaveAttribute("href", "/watch/premiere");
    const artwork = container.querySelector<HTMLImageElement>("img[data-testid='main-card-artwork']");
    expect(artwork?.getAttribute("src")).toBe("https://cdn.example/artwork/premiere.jpg");

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders an empty state when the Admin slider has no bound titles", async () => {
    const section: ExperienceSectionDto = {
      id: "sec-slider-empty",
      type: "hero_carousel",
      title: "Main Card Slider",
      items: [],
    };
    const { container } = render(<MainCardSlider section={section} />);

    expect(screen.getByRole("heading", { name: "Main Card Slider" })).toBeInTheDocument();
    expect(screen.getByText("No slides available yet.")).toBeInTheDocument();
    expect(screen.queryAllByRole("tab")).toHaveLength(0);

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("fires onTitleSelected from the active slide More Info action", () => {
    const onTitleSelected = vi.fn();
    render(<MainCardSlider section={SLIDER} onTitleSelected={onTitleSelected} />);

    fireEvent.click(screen.getByRole("link", { name: /More Info/ }));
    expect(onTitleSelected).toHaveBeenCalledWith(
      expect.objectContaining({ id: "11111111-1111-4111-8111-111111111111" }),
    );
  });
});
