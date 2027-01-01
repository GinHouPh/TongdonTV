import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { TitleSummaryDto } from "@tongdontv/react-shared-models";
import { DesktopMockArtwork } from "@/lib/desktop-mock-artwork";
import { ExperienceSectionRenderer } from "@/components/experience-renderer";

const sampleTitles: TitleSummaryDto[] = [
  {
    id: "t-1",
    slug: "horizon-signal",
    type: "movie",
    title: "Horizon Signal",
    synopsis: "Deep space transmission.",
    maturityRating: "pg13",
  },
  {
    id: "t-2",
    slug: "neon-meridian",
    type: "series",
    title: "Neon Meridian",
    synopsis: "Cyberpunk thriller.",
    maturityRating: "tv14",
  },
];

describe("Desktop SDUI Renderers & Mock Artwork (TASK-134)", () => {
  it("resolves deterministic FNV-1a mock artwork fallbacks", () => {
    expect(DesktopMockArtwork.bannerFor(sampleTitles[0])).toBe("/mock/banner_horizon_signal.webp");
    expect(DesktopMockArtwork.posterFor(sampleTitles[1])).toBe("/mock/poster_neon_meridian.webp");
    expect(DesktopMockArtwork.stillFor({ slug: "neon-meridian-s1-e1", title: "Ghost Relay" })).toBe(
      "/mock/still_ghost_relay.webp",
    );
    expect(DesktopMockArtwork.castPortraitFor("Alex Chen")).toMatch(/^\/mock\/cast_\d{2}\.webp$/);
  });

  it("renders collection_rail with See More modal and rank badges on top_ten_slider", () => {
    render(
      <>
        <ExperienceSectionRenderer
          section={{
            id: "rail-1",
            type: "collection_rail",
            title: "Trending",
            items: sampleTitles,
          }}
        />
        <ExperienceSectionRenderer
          section={{
            id: "top-1",
            type: "top_ten_slider",
            title: "Top 10",
            items: sampleTitles,
          }}
        />
      </>,
    );

    expect(screen.getByTestId("desktop-rank-top-1-1")).toHaveTextContent("1");
    fireEvent.click(screen.getByTestId("desktop-section-see-more-rail-1"));
    expect(screen.getByTestId("desktop-see-more-rail-1")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("desktop-see-more-close-rail-1"));
    expect(screen.queryByTestId("desktop-see-more-rail-1")).not.toBeInTheDocument();
  });

  it("renders vertical_thumbnail_banner, genre_tag_widget, persons_card_rail, tvshow_season, tvshow_tab & unsupported", () => {
    render(
      <>
        <ExperienceSectionRenderer
          section={{
            id: "vtb-1",
            type: "vertical_thumbnail_banner",
            title: "Spotlight",
            items: sampleTitles,
          }}
        />
        <ExperienceSectionRenderer
          section={{
            id: "gen-1",
            type: "genre_tag_widget",
            title: "Genres",
            genres: ["Action", "Sci-Fi"],
            items: [],
          }}
        />
        <ExperienceSectionRenderer
          section={{
            id: "per-1",
            type: "persons_card_rail",
            title: "Cast",
            items: [],
            persons: [{ name: "Alex Chen", role: "Lead" }],
          }}
        />
        <ExperienceSectionRenderer
          section={{
            id: "tv-1",
            type: "tvshow_season",
            title: "Series",
            items: sampleTitles,
          }}
        />
        <ExperienceSectionRenderer
          section={{
            id: "tab-1",
            type: "tvshow_tab",
            title: "Tabs",
            items: sampleTitles,
          }}
        />
        <ExperienceSectionRenderer
          section={{
            id: "unk-1",
            type: "unknown_future_type" as never,
            title: "Future",
            items: [],
          }}
        />
      </>,
    );

    expect(screen.getByTestId("desktop-vertical-banner-vtb-1")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-chip-gen-1-0")).toHaveTextContent("Action");
    expect(screen.getByTestId("desktop-persons-per-1")).toHaveTextContent("Alex Chen");
    expect(screen.getByTestId("desktop-season-selector-tv-1")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-tv-tabs-tab-1")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-unsupported-unk-1")).toHaveTextContent("Section unavailable");
  });
});
