import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ProviderImportWizard } from "@/components/import/provider-import-wizard";
import { SeasonEpisodesPanel, TvHierarchyPanel } from "@/components/content/tv-hierarchy-panel";
import { ADMIN_NAVIGATION_TREE, resolveActiveLevel2 } from "@/lib/admin-navigation";
import { MEDIA_LIBRARIES, resolveMediaLibrary } from "@/lib/content-helpers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

describe("Admin TV Shows, Seasons & Episodes UI (CR-047)", () => {
  const fetchSpy = vi.fn<typeof fetch>();

  beforeEach(() => {
    useAdminSessionStore.setState({
      accessToken: "test-token",
      refreshToken: "test-refresh",
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
    });
    fetchSpy.mockReset();
    vi.stubGlobal("fetch", fetchSpy);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("ProviderImportWizard renders seasons & episodes toggle for TV Shows and passes includeSeasonsAndEpisodes", async () => {
    const tvLibrary = MEDIA_LIBRARIES.find((l) => l.id === "tv")!;
    render(<ProviderImportWizard source="tmdb" library={tvLibrary} />);

    const toggle = screen.getByTestId("import-seasons-episodes-toggle").querySelector("input")!;
    expect(toggle.checked).toBe(true);

    fireEvent.click(screen.getByRole("tab", { name: "ID" }));
    fireEvent.change(screen.getByLabelText("TMDb ID"), { target: { value: "1399" } });

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            id: "series-1",
            slug: "game-of-thrones",
            type: "series",
            title: "Game of Thrones",
            maturityRating: "tvma",
            importedFrom: { source: "tmdb", externalId: "1399", importedSeasons: 8, importedEpisodes: 73 },
          },
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Import by TMDb ID" }));

    await waitFor(() => {
      expect(screen.getAllByText(/8 seasons, 73 episodes/).length).toBeGreaterThan(0);
    });

    const body = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(body.includeSeasonsAndEpisodes).toBe(true);
    expect(body.mediaType).toBe("series");
  });

  it("TvHierarchyPanel loads seasons & episodes and supports adding a season", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            series: { id: "s-1", slug: "nova", type: "series", title: "Nova", maturityRating: "pg13" },
            seasons: [
              {
                id: "season-1",
                slug: "nova-s1",
                type: "season",
                parentTitleId: "s-1",
                seasonNumber: 1,
                title: "Nova — Season 1",
                maturityRating: "pg13",
                editorialStatus: "draft",
                episodes: [
                  {
                    id: "ep-1",
                    slug: "nova-s1-e1",
                    type: "episode",
                    parentTitleId: "season-1",
                    seasonNumber: 1,
                    episodeNumber: 1,
                    title: "Pilot",
                    maturityRating: "pg13",
                    editorialStatus: "draft",
                  },
                ],
              },
            ],
            orphanEpisodes: [],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(
      <TvHierarchyPanel
        seriesId="s-1"
        seriesSlug="nova"
        seriesTitle="Nova"
        maturityRating="pg13"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Season 1: Nova — Season 1/)).toBeTruthy();
      expect(screen.getByText(/Pilot/)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "+ Add Season" }));
    expect(screen.getByTestId("add-season-form")).toBeTruthy();
  });

  it("separates Content Studio > TV Shows navigation into TV Shows, Seasons, and Episodes", () => {
    const contentModule = ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;
    const tvGroup = contentModule.level2.find((g) => g.id === "cnt-tv")!;
    expect(tvGroup.level3?.slice(0, 3)).toEqual([
      { id: "cnt-tv-list", label: "TV Shows", href: "/content/tv" },
      { id: "cnt-tv-seasons", label: "Seasons", href: "/content/tv/seasons" },
      { id: "cnt-tv-episodes", label: "Episodes", href: "/content/tv/episodes" },
    ]);
    expect(resolveMediaLibrary("/content/tv").types).toEqual(["series"]);
    expect(resolveMediaLibrary("/content/tv/seasons").types).toEqual(["season"]);
    expect(resolveMediaLibrary("/content/tv/episodes").types).toEqual(["episode"]);
  });

  it("SeasonEpisodesPanel renders season episodes and inline + Add Episode form", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            series: { id: "s-1", slug: "nova", type: "series", title: "Nova", maturityRating: "pg13" },
            seasons: [
              {
                id: "season-1",
                slug: "nova-s1",
                type: "season",
                parentTitleId: "s-1",
                seasonNumber: 1,
                title: "Nova — Season 1",
                maturityRating: "pg13",
                editorialStatus: "draft",
                episodes: [
                  {
                    id: "ep-1",
                    slug: "nova-s1-e1",
                    type: "episode",
                    parentTitleId: "season-1",
                    seasonNumber: 1,
                    episodeNumber: 1,
                    title: "Pilot",
                    maturityRating: "pg13",
                    editorialStatus: "draft",
                  },
                ],
              },
            ],
            orphanEpisodes: [],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(
      <SeasonEpisodesPanel
        seasonId="season-1"
        seasonSlug="nova-s1"
        seasonTitle="Nova — Season 1"
        seasonNumber={1}
        maturityRating="pg13"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Episodes in Nova — Season 1 \(1\)/)).toBeTruthy();
      expect(screen.getByText(/Parent TV Show: Nova/)).toBeTruthy();
      expect(screen.getByText(/Pilot/)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "+ Add Episode" }));
    expect(screen.getByTestId("season-add-episode-form")).toBeTruthy();
  });

  it("resolveActiveLevel2 respects ?library=tv|seasons|episodes on /content/[id] routes", () => {
    const contentModule = ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;
    expect(resolveActiveLevel2(contentModule, "/content/abc-123", { library: "tv" }).id).toBe("cnt-tv");
    expect(resolveActiveLevel2(contentModule, "/content/abc-123", { library: "seasons" }).id).toBe("cnt-tv");
    expect(resolveActiveLevel2(contentModule, "/content/abc-123", { library: "episodes" }).id).toBe("cnt-tv");
  });
});
