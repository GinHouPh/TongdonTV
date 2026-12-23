import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProviders } from "@/components/admin-providers";
import ExperiencePagesDirectoryPage from "@/app/experience/page";
import ExperiencePagesManagerPage from "@/app/experience/pages/page";
import ExperienceStudioPage from "@/app/experience/studio/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/experience",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function resolveFetchUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function jsonOk(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function signInEditor() {
  useAdminSessionStore.setState({
    accessToken: "editor-token",
    refreshToken: "rt",
    mfaVerified: true,
    roles: ["content_editor", "super_admin"],
    user: { id: "u-ed", email: "editor@tongdontv.local", status: "active" },
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useAdminSessionStore.getState().clearSession();
});

describe("TASK-070 CR-019 Experience Pages Directory, Creation Modal & Studio Route", () => {
  it("lists pages with search/filter/sort/Grid-List view, creates a new page via modal, deletes pages, and has 0 axe violations", async () => {
    signInEditor();

    let pagesDb: Array<{
      pageSlug: string;
      pageName: string;
      description: string;
      thumbnailUrl?: string;
      platform: string;
      status: string;
      version: number;
      sectionCount: number;
      publishedAt: string | null;
      updatedAt: string;
    }> = [
      {
        pageSlug: "home",
        pageName: "Mix",
        description: "Primary OTT home",
        thumbnailUrl: "https://cdn.example/mix.jpg",
        platform: "all",
        status: "published",
        version: 2,
        sectionCount: 4,
        publishedAt: "2026-12-15T06:00:00Z",
        updatedAt: "2026-12-15T06:00:00Z",
      },
      {
        pageSlug: "movies",
        pageName: "Movies",
        description: "Catalog films",
        platform: "web",
        status: "draft",
        version: 1,
        sectionCount: 2,
        publishedAt: null,
        updatedAt: "2026-12-15T05:00:00Z",
      },
    ];

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = resolveFetchUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/admin/experience/pages/movies") && method === "DELETE") {
        pagesDb = pagesDb.filter((p) => p.pageSlug !== "movies");
        return new Response(null, { status: 204 });
      }
      if (url.includes("/api/v1/admin/experience/pages") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          pageName: string;
          pageSlug: string;
          description?: string;
          thumbnailUrl?: string;
          platform: string;
        };
        pagesDb = [
          ...pagesDb,
          {
            pageSlug: body.pageSlug,
            pageName: body.pageName,
            description: body.description ?? "",
            thumbnailUrl: body.thumbnailUrl ?? "",
            platform: body.platform,
            status: "draft",
            version: 1,
            sectionCount: 1,
            publishedAt: null,
            updatedAt: "2026-12-15T09:00:00Z",
          },
        ];
        return jsonOk(
          {
            id: "exp-new-1",
            pageSlug: body.pageSlug,
            platform: body.platform,
            status: "draft",
            version: 1,
            pageMeta: { pageName: body.pageName, description: body.description, thumbnailUrl: body.thumbnailUrl },
            hero: null,
            sections: [],
            rails: [],
          },
          201,
        );
      }
      if (url.includes("/api/v1/admin/experience/pages")) {
        return jsonOk({ data: pagesDb });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperiencePagesDirectoryPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("Mix")).toBeInTheDocument();
    expect(screen.getByText("Movies")).toBeInTheDocument();

    // View mode toggle: Grid -> List
    fireEvent.click(screen.getByRole("button", { name: "List View" }));
    expect(screen.getByTestId("exp-pages-table")).toBeInTheDocument();

    // Filter by search
    fireEvent.change(screen.getByLabelText("Search pages"), { target: { value: "Movies" } });
    expect(screen.queryByText("Mix")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search pages"), { target: { value: "" } });

    // Open New Page modal & submit
    fireEvent.click(screen.getByRole("button", { name: "+ New Page" }));
    expect(screen.getByRole("dialog", { name: "Create New Page" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Page Name"), { target: { value: "Kids Zone" } });
    expect((screen.getByLabelText("Page Slug") as HTMLInputElement).value).toBe("kids-zone");
    fireEvent.change(screen.getByLabelText("Thumbnail URL"), {
      target: { value: "https://cdn.example/kids.jpg" },
    });
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Animated series and family cinema" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create & Open Studio" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/admin/experience/pages"),
        expect.objectContaining({ method: "POST" }),
      );
    });

    // Delete page with confirmation
    fireEvent.click(screen.getByRole("button", { name: "Delete Movies" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm Delete" }));

    await waitFor(() => {
      expect(screen.queryByText("Movies")).not.toBeInTheDocument();
    });

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("shows each page layout as an expandable Hierarchy View tree", async () => {
    signInEditor();

    const pagesDb = [
      {
        pageSlug: "home",
        pageName: "Mix",
        description: "Primary OTT home",
        platform: "all",
        status: "published",
        version: 1,
        sectionCount: 1,
        publishedAt: "2026-12-15T06:00:00Z",
        updatedAt: "2026-12-15T06:00:00Z",
      },
      {
        pageSlug: "movies",
        pageName: "Movies",
        description: "Catalog films",
        platform: "web",
        status: "published",
        version: 2,
        sectionCount: 1,
        publishedAt: "2026-12-15T05:00:00Z",
        updatedAt: "2026-12-15T05:00:00Z",
      },
    ];

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = resolveFetchUrl(input);
      if (url.includes("/api/v1/admin/experience/pages")) {
        return jsonOk({ data: pagesDb });
      }
      if (url.includes("/api/v1/admin/experience") && url.includes("pageSlug=home")) {
        return jsonOk({
          id: "exp-home",
          pageSlug: "home",
          platform: "all",
          status: "published",
          version: 1,
          pageMeta: { pageName: "Mix", description: "Primary OTT home" },
          hero: null,
          sections: [
            {
              id: "sec-hero-home",
              type: "main_banner",
              title: "Mix",
              headline: "Mix",
              ctaLabel: "Watch Now",
              ctaHref: "/p/home",
              items: [],
            },
          ],
          rails: [],
        });
      }
      if (url.includes("/api/v1/admin/experience") && url.includes("pageSlug=movies")) {
        return jsonOk({
          id: "exp-movies",
          pageSlug: "movies",
          platform: "web",
          status: "published",
          version: 2,
          pageMeta: { pageName: "Movies", description: "Catalog films" },
          hero: null,
          sections: [
            {
              id: "sec-rail-movies",
              type: "collection_rail",
              title: "Trending Movies",
              cardStyle: "portrait",
              items: [
                {
                  id: "t-1",
                  slug: "horizon-signal",
                  title: "Horizon Signal",
                  type: "movie",
                  maturityRating: "PG13",
                  genres: ["Sci-Fi", "Thriller"],
                  synopsis: "A signal from the edge of the solar system.",
                },
                {
                  id: "t-2",
                  slug: "neon-meridian",
                  title: "Neon Meridian",
                  type: "series",
                  maturityRating: "TV-MA",
                },
              ],
            },
            {
              id: "sec-promo-movies",
              type: "simple_banner",
              title: "Weekend Premiere",
              headline: "Weekend Premiere",
              ctaLabel: "Watch Now",
              ctaHref: "/p/movies",
              items: [],
            },
          ],
          rails: [],
        });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperiencePagesDirectoryPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("Mix")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hierarchy View" }));

    expect(await screen.findByTestId("exp-pages-hierarchy")).toBeInTheDocument();
    expect(await screen.findByText("Main Hero Banner (main_banner)")).toBeInTheDocument();
    expect(await screen.findByText("Collection Card Rail (collection_rail)")).toBeInTheDocument();
    expect(screen.getByText("Simple Banner (simple_banner)")).toBeInTheDocument();
    expect(screen.getByText("Bound titles")).toBeInTheDocument();
    expect(screen.getByText("2 title(s)")).toBeInTheDocument();
    expect(screen.getAllByText("Watch Now → /p/home").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId("exp-hierarchy-page-home-all")).toBeInTheDocument();
    expect(screen.getByTestId("exp-hierarchy-page-movies-web")).toBeInTheDocument();

    // Section widgets are expanded into their concrete child components.
    expect(screen.getAllByText("Hero component").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Banner component")).toBeInTheDocument();
    expect(screen.getByText("Movie Card")).toBeInTheDocument();
    expect(screen.getByText("TV Show Card")).toBeInTheDocument();
    expect(screen.getAllByText("Horizon Signal").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Neon Meridian").length).toBeGreaterThanOrEqual(1);
    // Card components carry the bound title metadata.
    expect(screen.getAllByText("Maturity rating").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("PG13")).toBeInTheDocument();
    expect(screen.getByText("TV-MA")).toBeInTheDocument();
    expect(screen.getByText("Sci-Fi, Thriller")).toBeInTheDocument();
    expect(screen.getByText("A signal from the edge of the solar system.")).toBeInTheDocument();
    expect(screen.getByText("/horizon-signal")).toBeInTheDocument();

    // Layouts are fetched per page from the admin experience endpoint.
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("pageSlug=home"),
        expect.objectContaining({ method: "GET" }),
      );
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("pageSlug=movies"),
        expect.objectContaining({ method: "GET" }),
      );
    });

    // Collapsing a page hides its tree body and flips aria-expanded.
    const collapseHome = screen.getByRole("button", { name: "Collapse Mix layout hierarchy" });
    expect(collapseHome).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(collapseHome);
    expect(screen.queryAllByText("Watch Now → /p/home")).toHaveLength(0);
    expect(screen.queryAllByText("Hero component")).toHaveLength(0);
    expect(
      screen.getByRole("button", { name: "Expand Mix layout hierarchy" }),
    ).toHaveAttribute("aria-expanded", "false");

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders /experience/studio without Page Context header / Back link, with Created pages tabs including newly added pages", async () => {
    signInEditor();
    window.history.replaceState(null, "", "/experience/studio?pageSlug=movies&platform=web");

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = resolveFetchUrl(input);
      if (url.includes("/api/v1/admin/experience/pages")) {
        return jsonOk({
          data: [
            {
              pageSlug: "festival",
              pageName: "Festival Hub",
              platform: "web",
              status: "draft",
              version: 1,
              sectionCount: 1,
            },
            {
              pageSlug: "uncaptioned-page",
              platform: "web",
              status: "draft",
              version: 1,
              sectionCount: 1,
            },
          ],
        });
      }
      if (url.includes("/api/v1/admin/experience/history")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/experience")) {
        return jsonOk({
          id: "exp-s-1",
          pageSlug: "movies",
          platform: "web",
          status: "draft",
          version: 1,
          pageMeta: { pageName: "Movies", description: "Catalog films" },
          hero: null,
          sections: [],
          rails: [],
        });
      }
      if (url.includes("/api/v1/admin/collections")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/titles")) {
        return jsonOk({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 1 } });
      }
      return jsonOk({});
    });

    render(
      <AdminProviders>
        <ExperienceStudioPage />
      </AdminProviders>,
    );

    expect(await screen.findByTestId("exp-widget-toolbox")).toBeInTheDocument();
    expect(screen.queryByText("Page Context & Target Bar")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Back to Pages/i })).not.toBeInTheDocument();

    // Top-middle "Created pages" tabs include defaults plus recently added pages.
    const tabs = await screen.findByRole("navigation", { name: "Created pages" });
    await waitFor(() =>
      expect(within(tabs).getByRole("button", { name: "Festival Hub" })).toBeInTheDocument(),
    );
    expect(within(tabs).getByRole("button", { name: "Mix" })).toBeInTheDocument();
    expect(within(tabs).getByRole("button", { name: "Movies" })).toBeInTheDocument();
    expect(within(tabs).getByRole("button", { name: "uncaptioned-page" })).toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.some(([u]) =>
        resolveFetchUrl(u as RequestInfo).includes("/api/v1/admin/experience/pages"),
      ),
    ).toBe(true);
  });

  it("loads all platforms into a scrollable Created Pages Browser on /experience/pages", async () => {
    signInEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = resolveFetchUrl(input);
      if (url.includes("/api/v1/admin/experience/pages")) {
        return jsonOk({
          data: [
            { pageSlug: "home", pageName: "Mix", platform: "all", status: "published", version: 2, sectionCount: 4 },
            { pageSlug: "festival", pageName: "Festival Hub", platform: "web", status: "draft", version: 1, sectionCount: 1 },
            { pageSlug: "sports", pageName: "   ", platform: "mobile", status: "draft", version: 1, sectionCount: 1 },
          ],
        });
      }
      if (url.includes("/api/v1/admin/experience/navigation")) {
        return jsonOk({ id: "nav-1", platform: "all", status: "draft", version: 1, items: [] });
      }
      return jsonOk({});
    });

    render(
      <AdminProviders>
        <ExperiencePagesManagerPage />
      </AdminProviders>,
    );

    const browser = await screen.findByTestId("wp-pages-browser");
    const list = await within(browser).findByTestId("wp-pages-list");
    // Scrollable list container so long page lists remain browsable.
    expect(list.style.overflowY).toBe("auto");
    expect(list.style.maxHeight).not.toBe("");

    // Recently added non-core pages are listed with human names (or slug fallback).
    expect(within(list).getByText("Festival Hub")).toBeInTheDocument();
    expect(within(list).getByText("sports")).toBeInTheDocument();
    // Core pages are still present and de-duplicated with the "home" row.
    expect(within(list).getAllByText("Mix")).toHaveLength(1);

    // "all" platform loads every page (no platform filter in the request).
    const pageCall = fetchSpy.mock.calls
      .map(([u]) => resolveFetchUrl(u as RequestInfo))
      .find((url) => url.includes("/api/v1/admin/experience/pages"));
    expect(pageCall).toBeTruthy();
    expect(pageCall).not.toContain("platform=");
  });
});
