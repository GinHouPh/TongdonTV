import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TitleDetailClient } from "@/components/title-detail-client";

describe("Consumer Web TV Series Season & Episode view (CR-047)", () => {
  const fetchSpy = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchSpy.mockReset();
    vi.stubGlobal("fetch", fetchSpy);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders season tabs and switches episode list for a series", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            id: "series-1",
            slug: "nova",
            type: "series",
            title: "Nova",
            maturityRating: "pg13",
            synopsis: "Sci-fi series.",
            seasons: [
              {
                id: "s1",
                slug: "nova-s1",
                type: "season",
                seasonNumber: 1,
                title: "Season 1",
                maturityRating: "pg13",
                episodes: [
                  {
                    id: "ep1",
                    slug: "nova-s1-e1",
                    type: "episode",
                    episodeNumber: 1,
                    title: "Pilot",
                    maturityRating: "pg13",
                  },
                ],
              },
              {
                id: "s2",
                slug: "nova-s2",
                type: "season",
                seasonNumber: 2,
                title: "Season 2",
                maturityRating: "pg13",
                episodes: [
                  {
                    id: "ep2",
                    slug: "nova-s2-e1",
                    type: "episode",
                    episodeNumber: 1,
                    title: "Return",
                    maturityRating: "pg13",
                  },
                ],
              },
            ],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(<TitleDetailClient slug="nova" />);

    await waitFor(() => {
      expect(screen.getByText(/E1: Pilot/)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("tab", { name: "Season 2" }));
    expect(screen.getByText(/E1: Return/)).toBeTruthy();
  });
});
