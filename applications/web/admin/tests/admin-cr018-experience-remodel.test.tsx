import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProviders } from "@/components/admin-providers";
import ExperienceBuilderPage from "@/app/experience/studio/page";
import ExperiencePagesManagerPage from "@/app/experience/pages/page";
import ExperienceAppearancePage from "@/app/experience/appearance/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/experience",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

function signInEditor() {
  useAdminSessionStore.getState().setSession({
    user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
    accessToken: "editor-jwt",
    refreshToken: "rt-1",
    roles: ["content_editor"],
    mfaVerified: true,
  });
}

function resolveFetchUrl(input: string | URL | Request): string {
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

describe("TASK-065 CR-018 Remodeled 3-Pane Page Builder, WP Header/Menu Studio & Footer Builder", () => {
  it("renders Elementor-style 3-pane Page Builder (Toolbox | Section Stack | Properties Inspector) across 12 OTT widgets with 0 axe violations", async () => {
    window.history.replaceState(null, "", "/experience?platform=web&pageSlug=home");
    signInEditor();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = resolveFetchUrl(input);
      if (url.includes("/api/v1/admin/experience/history")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/experience/pages")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/collections")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/titles")) return jsonOk({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } });
      if (url.includes("/api/v1/admin/experience")) {
        return jsonOk({
          id: "ver-1",
          pageSlug: "home",
          platform: "web",
          status: "published",
          version: 1,
          hero: null,
          sections: [],
          rails: [],
        });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperienceBuilderPage />
      </AdminProviders>,
    );

    const toolbox = await screen.findByTestId("exp-widget-toolbox");
    const canvas = screen.getByTestId("exp-section-canvas");
    const inspector = screen.getByTestId("exp-properties-inspector");
    expect(toolbox).toBeInTheDocument();
    expect(canvas).toBeInTheDocument();
    expect(inspector).toBeInTheDocument();

    // Add Top 10 Ranked Slider widget from left toolbox
    fireEvent.click(within(toolbox).getByRole("button", { name: /Add Top 10 Ranked Slider/i }));
    expect(within(canvas).getByText(/Top 10 Ranked Slider/i)).toBeInTheDocument();
    expect(within(inspector).getByLabelText(/Show 1-10 Rank Overlay Numbers/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders WordPress-style Menu Builder with Created Pages Browser, sub-menu indentation, and 3-part Header configurator on /experience/pages with 0 axe violations", async () => {
    signInEditor();

    let savedBody: Record<string, unknown> | null = null;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = resolveFetchUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/admin/experience/pages")) {
        return jsonOk({
          data: [
            { pageSlug: "home", platform: "web", status: "published", version: 1, sectionCount: 2 },
            { pageSlug: "movies", platform: "web", status: "published", version: 1, sectionCount: 3 },
          ],
        });
      }
      if (url.includes("/api/v1/admin/experience/navigation")) {
        if (method === "PUT" && typeof init?.body === "string") {
          savedBody = JSON.parse(init.body) as Record<string, unknown>;
          return jsonOk({
            id: "nav-2",
            platform: "all",
            status: "published",
            version: 2,
            items: savedBody.items,
            header: savedBody.header,
          });
        }
        return jsonOk({
          id: "nav-1",
          platform: "all",
          status: "published",
          version: 1,
          items: [
            {
              id: "nav-mix",
              parentId: null,
              label: "Mix",
              targetPageSlug: "home",
              sortOrder: 0,
              isActive: true,
              platforms: ["web"],
            },
          ],
          header: {
            logoShape: "rectangle",
            logoText: "TongdonTV",
            styleVariant: "solid",
            alignment: "left",
            heightPx: 64,
            actions: [
              { id: "act-search", kind: "search", label: "Search", enabled: true, sortOrder: 0 },
              { id: "act-library", kind: "library", label: "Library", enabled: true, sortOrder: 1 },
              { id: "act-playlist", kind: "playlist", label: "Playlist", enabled: true, sortOrder: 2 },
              { id: "act-account", kind: "account", label: "Account", enabled: true, sortOrder: 3 },
            ],
          },
        });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperiencePagesManagerPage />
      </AdminProviders>,
    );

    const browser = await screen.findByTestId("wp-pages-browser");
    expect(within(browser).getByLabelText(/Movies/i)).toBeInTheDocument();
    fireEvent.click(within(browser).getByLabelText(/Movies/i));
    fireEvent.click(within(browser).getByRole("button", { name: /Add Selected to Menu/i }));

    // Indent newly added item into sub-menu under Mix
    const indentBtns = screen.getAllByRole("button", { name: /Make Sub-Item/i });
    fireEvent.click(indentBtns[indentBtns.length - 1]!);

    fireEvent.change(screen.getByLabelText(/Logo shape/i), { target: { value: "square" } });
    expect(screen.getByTestId("client-header-preview")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Publish Navigation" }));
    expect(await screen.findByText(/Navigation menu published/i)).toBeInTheDocument();
    expect(savedBody).not.toBeNull();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders Footer Builder (Company Info & Quick Link Columns) alongside Themes & Popups on /experience/appearance with 0 axe violations", async () => {
    signInEditor();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = resolveFetchUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/admin/experience/appearance")) {
        if (method === "PUT" && typeof init?.body === "string") {
          const body = JSON.parse(init.body) as Record<string, unknown>;
          return jsonOk({
            id: "app-2",
            platform: "all",
            status: "published",
            version: 2,
            theme: body.theme,
            popups: body.popups,
            footer: body.footer,
          });
        }
        return jsonOk({
          id: "app-1",
          platform: "all",
          status: "draft",
          version: 1,
          theme: {
            presetName: "Editorial Crimson Dark",
            accentColor: "#D90429",
            surfaceMode: "dark",
            bannerText: "Early Access",
          },
          popups: [],
          footer: {
            companyName: "TongdonTV",
            companyDescription: "OTT Studio",
            copyrightText: "© 2026 TongdonTV",
            columns: [],
            socialLinks: [],
          },
        });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperienceAppearancePage />
      </AdminProviders>,
    );

    expect(await screen.findByLabelText(/Company \/ Brand Name/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Add Footer Column/i }));
    expect(screen.getByTestId("client-footer-preview")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Publish Appearance" }));
    expect(await screen.findByText(/Appearance & popups published/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("exposes Main Hero Banner properties, Episode media type filter, and paginated TV series", async () => {
    signInEditor();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/admin/experience/history")) return jsonOk({ data: [] });
      if (url.includes("/admin/experience/pages")) return jsonOk({ data: [] });
      if (url.includes("/admin/experience")) {
        return jsonOk({
          id: "exp-hero",
          pageSlug: "home",
          platform: "all",
          status: "published",
          version: 1,
          hero: null,
          sections: [
            {
              id: "sec-hero-1",
              type: "main_banner",
              title: "Featured Hero Banner",
              layoutVariant: "showcase",
              headline: "Hero Headline",
              subheadline: "Hero Subheadline",
              ctaLabel: "Watch Now",
              ctaHref: "/watch/1",
              items: [],
            },
          ],
          rails: [],
        });
      }
      if (url.includes("/admin/titles") && url.includes("type=series")) {
        return jsonOk({
          data: [
            {
              id: "series-recent",
              slug: "recent-show",
              type: "series",
              title: "Recent TV Show",
              maturityRating: "tv14",
              editorialStatus: "published",
            },
          ],
          pagination: { total: 1, page: 1, limit: 100, pages: 1 },
        });
      }
      if (url.includes("/admin/titles")) {
        return jsonOk({
          data: [
            {
              id: "ep-1",
              slug: "pilot-episode",
              type: "episode",
              title: "Pilot Episode",
              maturityRating: "tv14",
              editorialStatus: "published",
            },
          ],
          pagination: { total: 1, page: 1, limit: 100, pages: 1 },
        });
      }
      if (url.includes("/admin/collections")) return jsonOk({ data: [] });
      return jsonOk({});
    });

    render(
      <AdminProviders>
        <ExperienceBuilderPage />
      </AdminProviders>,
    );

    const inspector = await screen.findByTestId("exp-properties-inspector");
    expect(within(inspector).getByLabelText(/Subheadline \/ Synopsis/i)).toBeInTheDocument();
    expect(within(inspector).getByLabelText(/CTA link \/ route/i)).toBeInTheDocument();
    expect(within(inspector).getByLabelText(/Custom artwork URL/i)).toBeInTheDocument();
    expect(within(inspector).getByLabelText(/Fallback genres/i)).toBeInTheDocument();

    fireEvent.click(within(inspector).getByRole("tab", { name: "Layout" }));
    expect(within(inspector).getByLabelText(/Max items/i)).toBeInTheDocument();

    fireEvent.click(within(inspector).getByRole("tab", { name: "Media" }));
    const typeSelect = within(inspector).getByLabelText(/Filter by type/i) as HTMLSelectElement;
    const optionValues = Array.from(typeSelect.options).map((o) => o.value);
    expect(optionValues).toContain("episode");
    expect(optionValues).toContain("series");

    fireEvent.change(typeSelect, { target: { value: "episode" } });
    expect(within(inspector).getByText("Pilot Episode")).toBeInTheDocument();

    fireEvent.change(typeSelect, { target: { value: "series" } });
    expect(within(inspector).getByText("Recent TV Show")).toBeInTheDocument();
  });

  it("exposes spotlight and series binding properties for tvshow_season in inspector", async () => {
    signInEditor();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/admin/experience/history")) return jsonOk({ data: [] });
      if (url.includes("/admin/experience/pages")) return jsonOk({ data: [] });
      if (url.includes("/admin/experience")) {
        return jsonOk({
          id: "exp-season",
          pageSlug: "home",
          platform: "all",
          status: "published",
          version: 1,
          hero: null,
          sections: [
            {
              id: "sec-season-1",
              type: "tvshow_season",
              title: "Featured Show Explorer",
              headline: "TRENDING #1",
              subheadline: "A rogue architect discovers the flaw.",
              ctaLabel: "WATCH S1 E01",
              ctaHref: "/watch/s1e1",
              artworkUrl: "https://cdn.example.com/grid.jpg",
              items: [],
            },
          ],
          rails: [],
        });
      }
      if (url.includes("/admin/titles")) {
        return jsonOk({ data: [], pagination: { total: 0, page: 1, limit: 100, pages: 1 } });
      }
      if (url.includes("/admin/collections")) return jsonOk({ data: [] });
      return jsonOk({});
    });

    render(
      <AdminProviders>
        <ExperienceBuilderPage />
      </AdminProviders>,
    );

    const inspector = await screen.findByTestId("exp-properties-inspector");
    expect(within(inspector).getByLabelText(/^Headline$/i)).toBeInTheDocument();
    expect(within(inspector).getByLabelText(/Subheadline \/ Synopsis/i)).toBeInTheDocument();
    expect(within(inspector).getByLabelText(/CTA label/i)).toBeInTheDocument();
    expect(within(inspector).getByLabelText(/Custom artwork URL/i)).toBeInTheDocument();
    expect(within(inspector).getByText(/Bind TV Series/i)).toBeInTheDocument();
  });

  it("scopes the Media & Data tabs per widget type (persons, genres/tags, TV series, Live TV)", async () => {
    window.history.replaceState(null, "", "/experience?platform=web&pageSlug=home");
    signInEditor();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = resolveFetchUrl(input);
      if (url.includes("/api/v1/admin/experience/history")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/experience/pages")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/collections")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/persons")) {
        return jsonOk({
          data: [
            {
              id: "p-1",
              name: "Maya Lin",
              slug: "maya-lin",
              author: null,
              status: "published",
              excerpt: null,
              biography: null,
              thumbnailUrl: "https://cdn.example.com/maya.jpg",
              knownAs: "Director",
              placeOfBirth: null,
              birthDate: null,
              deathDate: null,
              seoDescription: null,
              categoryId: null,
              tagIds: [],
              awards: [],
              officialSite: null,
              height: null,
              personalData: {},
              createdAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/admin/genres")) {
        return jsonOk({
          data: [{ id: "g-1", name: "Sci-Fi", slug: "sci-fi", description: null, createdAt: "", updatedAt: "" }],
        });
      }
      if (url.includes("/api/v1/admin/tags")) {
        return jsonOk({
          data: [{ id: "tg-1", name: "Award Winner", slug: "award-winner", createdAt: "", updatedAt: "" }],
        });
      }
      if (url.includes("/api/v1/admin/titles")) {
        return jsonOk({
          data: [
            { id: "m-1", slug: "movie-1", type: "movie", title: "Crimson Movie", maturityRating: "PG-13" },
            { id: "s-1", slug: "series-1", type: "series", title: "Stellar Series", maturityRating: "TV-14" },
            { id: "l-1", slug: "live-1", type: "live_tv", title: "News 24 Live", maturityRating: "TV-G" },
          ],
          pagination: { total: 3, page: 1, limit: 100, pages: 1 },
        });
      }
      if (url.includes("/api/v1/admin/experience")) {
        return jsonOk({
          id: "ver-scoped",
          pageSlug: "home",
          platform: "web",
          status: "draft",
          version: 1,
          hero: null,
          sections: [
            { id: "sec-persons", type: "persons_card_rail", title: "Cast & Crew", persons: [], items: [] },
            { id: "sec-genres", type: "genre_tag_widget", title: "Browse Genres", genres: [], tags: [], items: [] },
            { id: "sec-tv", type: "tvshow_season", title: "TV Seasons", titleIds: [], items: [] },
            { id: "sec-live", type: "live_tv_guide", title: "Live Guide", titleIds: [], items: [] },
          ],
          rails: [],
        });
      }
      return jsonOk({});
    });

    render(
      <AdminProviders>
        <ExperienceBuilderPage />
      </AdminProviders>,
    );

    const inspector = await screen.findByTestId("exp-properties-inspector");
    const canvas = screen.getByTestId("exp-section-canvas");

    // 1. persons_card_rail -> Media tab shows ONLY Person / Cast & Crew Library
    fireEvent.click(within(inspector).getByRole("tab", { name: /^Media$/i }));
    const personsPicker = await within(inspector).findByTestId("exp-persons-media-picker");
    expect(within(personsPicker).getByText("Maya Lin")).toBeInTheDocument();
    expect(within(inspector).queryByText("Crimson Movie")).not.toBeInTheDocument();
    expect(within(inspector).queryByLabelText(/Search catalog titles to place/i)).not.toBeInTheDocument();
    fireEvent.click(within(personsPicker).getByRole("button", { name: /\+ Person/i }));
    expect(within(personsPicker).getByRole("button", { name: /Remove/i })).toBeInTheDocument();

    // Data tab for persons_card_rail does not show Bind Catalog Collection
    fireEvent.click(within(inspector).getByRole("tab", { name: /^Data$/i }));
    expect(within(inspector).queryByText(/Bind Catalog Collection/i)).not.toBeInTheDocument();

    // 2. genre_tag_widget -> Media tab shows ONLY Genres & Tags Library
    fireEvent.click(within(canvas).getByText("Browse Genres"));
    fireEvent.click(within(inspector).getByRole("tab", { name: /^Media$/i }));
    const taxonomyPicker = await within(inspector).findByTestId("exp-taxonomy-media-picker");
    expect(within(taxonomyPicker).getByText("Sci-Fi")).toBeInTheDocument();
    expect(within(taxonomyPicker).getByText("Award Winner")).toBeInTheDocument();
    expect(within(inspector).queryByText("Crimson Movie")).not.toBeInTheDocument();

    // 3. tvshow_season -> Media tab scopes to TV types only
    fireEvent.click(within(canvas).getByText("TV Seasons"));
    expect(within(inspector).getByText("TV Series & Episode Picker")).toBeInTheDocument();
    expect(within(inspector).getAllByText("Stellar Series").length).toBeGreaterThanOrEqual(1);
    expect(within(inspector).queryByText("Crimson Movie")).not.toBeInTheDocument();
    expect(within(inspector).queryByText("News 24 Live")).not.toBeInTheDocument();

    // 4. live_tv_guide -> Media tab scopes to Live TV channels only
    fireEvent.click(within(canvas).getByText("Live Guide"));
    expect(within(inspector).getByText("Live TV Channel Picker")).toBeInTheDocument();
    expect(within(inspector).getAllByText("News 24 Live").length).toBeGreaterThanOrEqual(1);
    expect(within(inspector).queryByText("Crimson Movie")).not.toBeInTheDocument();
    expect(within(inspector).queryByText("Stellar Series")).not.toBeInTheDocument();
  });
});
