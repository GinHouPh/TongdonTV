import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExperienceSectionDto } from "@tongdontv/react-shared-models";
import { MainHeroBanner } from "./index.js";

afterEach(() => {
  cleanup();
});

const SECTION: ExperienceSectionDto = {
  id: "sec-hero-1",
  type: "main_banner",
  title: "Featured Hero Banner",
  headline: "Stellar Drift",
  subheadline: "A deep-space salvage crew races a dying star.",
  ctaLabel: "Watch Now",
  ctaHref: "/watch/11111111-1111-4111-8111-111111111111",
  artworkUrl: "https://cdn.example/artwork/stellar-drift.jpg",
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

describe("MainHeroBanner (CR-027)", () => {
  it("renders Admin headline, eyebrow, pills, synopsis, artwork and CTA with axe-clean markup", async () => {
    const { container } = render(<MainHeroBanner section={SECTION} fillViewport={false} />);

    expect(screen.getByRole("heading", { name: "Stellar Drift" })).toBeInTheDocument();
    expect(screen.getByText("FEATURED HERO BANNER")).toBeInTheDocument();
    expect(screen.getByText("Movie")).toBeInTheDocument();
    expect(screen.getByText("PG13")).toBeInTheDocument();
    expect(screen.getByText("A deep-space salvage crew races a dying star.")).toBeInTheDocument();

    const artwork = container.querySelector<HTMLImageElement>("img[data-testid='main-hero-artwork']");
    expect(artwork?.getAttribute("src")).toBe("https://cdn.example/artwork/stellar-drift.jpg");

    const cta = screen.getByRole("link", { name: /Watch Now/ });
    expect(cta).toHaveAttribute("href", "/watch/11111111-1111-4111-8111-111111111111");

    const info = screen.getByRole("link", { name: /More Info/ });
    expect(info).toHaveAttribute("href", "/title/stellar-drift");

    expect(container.querySelector("[data-testid='main-hero-banner']")).toHaveAttribute(
      "data-fill-viewport",
      "false",
    );

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("falls back to first-item title/synopsis and a deterministic gradient placeholder when Admin fields are empty", async () => {
    const section: ExperienceSectionDto = {
      id: "sec-hero-2",
      type: "hero_banner",
      title: "Spotlight Banner",
      items: [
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
    const { container } = render(<MainHeroBanner section={section} />);

    expect(screen.getByRole("heading", { name: "Orbit Zero" })).toBeInTheDocument();
    expect(screen.getByText("SPOTLIGHT BANNER")).toBeInTheDocument();
    expect(screen.getByText("Series")).toBeInTheDocument();
    expect(screen.getByText("PG")).toBeInTheDocument();
    expect(screen.getByText("Station crew holds the line.")).toBeInTheDocument();
    expect(container.querySelector("img[data-testid='main-hero-artwork']")).toBeNull();
    expect(container.querySelector("[data-testid='main-hero-placeholder']")).not.toBeNull();

    // No Admin CTA: the hero still offers a contextual primary action to the title.
    const watch = screen.getByRole("link", { name: /Watch Orbit Zero/ });
    expect(watch).toHaveAttribute("href", "/watch/22222222-2222-4222-8222-222222222222");

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders a curated promo hero with no bound title", async () => {
    const section: ExperienceSectionDto = {
      id: "sec-hero-3",
      type: "main_banner",
      title: "Weekend Premiere",
      headline: "Included with your plan",
      subheadline: "Every premiere, every screen.",
      ctaLabel: "Browse Now",
      ctaHref: "/browse",
      items: [],
    };
    const { container } = render(<MainHeroBanner section={section} fillViewport />);

    expect(screen.getByRole("heading", { name: "Included with your plan" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Browse Now/ })).toHaveAttribute("href", "/browse");
    expect(screen.queryByRole("link", { name: /More Info/ })).toBeNull();
    expect(container.querySelector("[data-testid='main-hero-banner']")).toHaveAttribute(
      "data-fill-viewport",
      "true",
    );

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("fires onCtaSelected instead of navigating when the host handles CTA clicks", () => {
    const onCtaSelected = vi.fn();
    render(<MainHeroBanner section={SECTION} onCtaSelected={onCtaSelected} />);

    fireEvent.click(screen.getByRole("link", { name: /Watch Now/ }));
    expect(onCtaSelected).toHaveBeenCalledWith("/watch/11111111-1111-4111-8111-111111111111");
  });
});
