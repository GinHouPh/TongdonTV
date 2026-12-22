import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

const EDIT_TITLE_ID = "11111111-1111-4111-8111-111111111111";
const SOLAR_TITLE_ID = "22222222-2222-4222-8222-222222222222";
const TAG_ID = "33333333-3333-4333-8333-333333333333";
const CATEGORY_ID = "44444444-4444-4444-8444-444444444444";
const COLLECTION_ID = "55555555-5555-4555-8555-555555555555";

let mockSectionParam = "";

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: EDIT_TITLE_ID }),
  usePathname: () => `/content/${EDIT_TITLE_ID}`,
  useSearchParams: () => new URLSearchParams(mockSectionParam ? { section: mockSectionParam } : {}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import ContentStudioPage from "@/app/content/page";
import ContentEditPage from "@/app/content/[id]/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  mockSectionParam = "";
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

function signInContentEditor() {
  useAdminSessionStore.getState().setSession({
    user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
    accessToken: "editor-jwt",
    refreshToken: "rt-1",
    roles: ["content_editor", "reviewer_publisher"],
    mfaVerified: true,
  });
}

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

function baseEditTitle() {
  return {
    id: EDIT_TITLE_ID,
    slug: "midnight-signal",
    type: "series",
    title: "Midnight Signal",
    synopsis: "Noir sci-fi anthology",
    maturityRating: "tv14",
    genres: ["Sci-Fi", "Thriller"],
    castCrew: [
      { name: "Aria Lin", role: "Creator" },
      { name: "Kai Moon", role: "Cast" },
    ],
    relatedTitleIds: [],
    editorialStatus: "draft",
    version: 1,
    // TMDb-aligned metadata imported earlier. Fields no longer rendered in the
    // restructured editor must be omitted from the PATCH so the server keeps them.
    metadata: {
      year: 2024,
      releaseDate: "2024-01-15",
      lastAirDate: "2026-06-01",
      runtimeMinutes: 45,
      rating: 8.4,
      voteCount: 1200,
      tmdbId: "99999",
      imdbId: "tt9999999",
      tagline: "Every signal tells a story.",
      originalTitle: "Midnight Signal",
      originalLanguage: "en",
      releaseStatus: "Returning Series",
      posterUrl: "https://image.tmdb.org/t/p/w500/ms-poster.jpg",
      backdropUrl: "https://image.tmdb.org/t/p/w1280/ms-backdrop.jpg",
      homepage: "https://example.com/midnight-signal",
      popularity: 42.5,
      originCountries: ["US"],
      languages: ["en"],
      productionCompanies: ["Night Owl TV"],
      productionCountries: ["United States of America"],
      spokenLanguages: ["English"],
      numberOfSeasons: 3,
      numberOfEpisodes: 24,
      inProduction: true,
      networks: ["HBO"],
    },
  };
}

describe("CR-016 StreamIt Content Library Toolbar, DataTable & Dedicated /content/[id] Edit Page", () => {
  it("renders StreamIt-style opposed toolbar, hides advanced filters inside slide-over drawer until opened, renders clean DataTable with Edit links & hints, and passes axe-core", async () => {
    signInContentEditor();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            {
              id: EDIT_TITLE_ID,
              slug: "midnight-signal",
              type: "series",
              title: "Midnight Signal",
              synopsis: "Noir sci-fi anthology",
              maturityRating: "tv14",
              genres: ["Sci-Fi", "Thriller"],
              editorialStatus: "draft",
              version: 1,
            },
            {
              id: SOLAR_TITLE_ID,
              slug: "solar-drift",
              type: "movie",
              title: "Solar Drift",
              synopsis: "Deep orbit mission",
              maturityRating: "pg13",
              genres: ["Action"],
              editorialStatus: "published",
              version: 3,
            },
          ],
          pagination: { total: 2, page: 1, limit: 50, pages: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const { container } = render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    const toolbar = await screen.findByTestId("content-toolbar");
    expect(within(toolbar).getByLabelText("Editorial Status")).toBeInTheDocument();
    expect(within(toolbar).getByLabelText("Search titles")).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: /Advanced Filter/i })).toBeInTheDocument();
    // Secondary dropdowns are tucked inside the slide-over drawer instead of crowding the main bar
    expect(screen.queryByRole("dialog", { name: "Advanced Content Filters" })).not.toBeInTheDocument();

    const table = await screen.findByTestId("content-catalog-table");
    expect(table.tagName).toBe("TABLE");
    expect(within(table).getByRole("columnheader", { name: "Media" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Status" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Action" })).toBeInTheDocument();

    const editLink = within(table).getByRole("link", { name: "Edit Midnight Signal" });
    expect(editLink).toHaveAttribute("href", `/content/${EDIT_TITLE_ID}`);
    expect(editLink).toHaveAttribute("data-hint", "Edit media details");

    // Status quick filter works cleanly from top bar
    fireEvent.change(within(toolbar).getByLabelText("Editorial Status"), {
      target: { value: "published" },
    });
    expect(within(table).queryByText("Midnight Signal")).not.toBeInTheDocument();
    expect(within(table).getByText("Solar Drift")).toBeInTheDocument();

    // Open slide-over Advanced Filter drawer & filter by Type + Clear Filters
    fireEvent.click(within(toolbar).getByRole("button", { name: /Advanced Filter/i }));
    const drawer = await screen.findByRole("dialog", { name: "Advanced Content Filters" });
    expect(within(drawer).getByLabelText("Filter by type")).toBeInTheDocument();
    expect(within(drawer).getByLabelText("Filter by maturity")).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole("button", { name: "Clear filters" }));

    expect(await within(table).findByText("Midnight Signal")).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders the restructured editor: 2-row Metadata with category panes, 2-pane Media Assets & Quality with sources/artwork, territory save, WF-001 transitions and 0 axe violations", async () => {
    signInContentEditor();

    let version = 1;
    let titleState: Record<string, unknown> = baseEditTitle();
    const assetsState: Array<Record<string, unknown>> = [
      {
        id: "asset-1",
        titleId: EDIT_TITLE_ID,
        kind: "video_source",
        storageKey: "uploads/midnight/master.mp4",
        processingStatus: "ready",
        durationSeconds: 1500,
      },
    ];
    const patchBodies: Array<Record<string, unknown>> = [];
    const uploadUrlBodies: Array<Record<string, unknown>> = [];

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = resolveFetchUrl(input);
      const method = (init?.method ?? "GET").toUpperCase();

      if (url.startsWith("http://localhost:9000/")) {
        return new Response(null, { status: 200 });
      }
      if (method === "GET" && url.includes(`/api/v1/admin/titles/${EDIT_TITLE_ID}/assets`)) {
        return jsonOk({ data: assetsState });
      }
      if (method === "GET" && url.includes(`/api/v1/admin/titles/${EDIT_TITLE_ID}`)) {
        return jsonOk({ data: titleState });
      }
      if (method === "GET" && url.includes("/api/v1/admin/titles?")) {
        return jsonOk({
          data: [
            {
              id: SOLAR_TITLE_ID,
              slug: "solar-drift",
              type: "movie",
              title: "Solar Drift",
              synopsis: "Deep orbit mission",
              maturityRating: "pg13",
              genres: ["Action"],
              editorialStatus: "published",
              version: 3,
            },
          ],
          pagination: { total: 1, page: 1, limit: 100, pages: 1 },
        });
      }
      if (method === "GET" && url.includes("/api/v1/admin/categories")) {
        return jsonOk({
          data: [
            {
              id: CATEGORY_ID,
              name: "Sci-Fi Classics",
              slug: "sci-fi-classics",
              createdAt: "2026-12-01T00:00:00Z",
              updatedAt: "2026-12-01T00:00:00Z",
            },
          ],
        });
      }
      if (method === "GET" && url.includes("/api/v1/admin/collections")) {
        return jsonOk({
          data: [
            {
              id: COLLECTION_ID,
              slug: "sci-fi-essentials",
              title: "Sci-Fi Essentials",
              kind: "genre",
              sortOrder: 1,
              isActive: true,
              titleIds: [],
            },
          ],
        });
      }
      if (method === "GET" && url.includes("/api/v1/admin/tags")) {
        return jsonOk({
          data: [
            {
              id: TAG_ID,
              name: "Action",
              slug: "action",
              createdAt: "2026-12-01T00:00:00Z",
              updatedAt: "2026-12-01T00:00:00Z",
            },
          ],
        });
      }
      // CR-037: managed genres the editor may assign (no free-text creation).
      if (method === "GET" && url.includes("/api/v1/admin/genres")) {
        return jsonOk({
          data: [
            {
              id: "genre-drama",
              name: "Drama",
              slug: "drama",
              description: null,
              createdAt: "2026-12-01T00:00:00Z",
              updatedAt: "2026-12-01T00:00:00Z",
            },
            {
              id: "genre-comedy",
              name: "Comedy",
              slug: "comedy",
              description: null,
              createdAt: "2026-12-01T00:00:00Z",
              updatedAt: "2026-12-01T00:00:00Z",
            },
          ],
        });
      }
      if (method === "GET" && url.includes("/api/v1/admin/persons")) {
        return jsonOk({
          data: [
            {
              id: "p-nova",
              name: "Nova Ray",
              slug: "nova-ray",
              status: "published",
              tagIds: [],
              awards: [],
              personalData: {},
            },
          ],
          pagination: { total: 1, page: 1, limit: 8, pages: 1 },
        });
      }
      if (method === "PATCH" && url.includes(`/api/v1/admin/titles/${EDIT_TITLE_ID}`)) {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        patchBodies.push(body);
        version += 1;
        titleState = { ...titleState, ...body, version };
        return jsonOk({ data: titleState });
      }
      if (method === "POST" && url.includes("/api/v1/admin/assets/upload-url")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        uploadUrlBodies.push(body);
        const storageKey = `uploads/midnight/${String(body.kind)}-${String(body.filename)}`;
        assetsState.push({
          id: `asset-${uploadUrlBodies.length + 1}`,
          titleId: EDIT_TITLE_ID,
          kind: String(body.kind),
          storageKey,
          processingStatus: "uploaded",
        });
        return jsonOk(
          {
            assetId: `asset-${uploadUrlBodies.length + 1}`,
            uploadUrl: "http://localhost:9000/signed?X-Amz-Signature=abc",
            storageKey,
          },
          201,
        );
      }
      if (
        method === "POST" &&
        url.includes(`/api/v1/admin/titles/${EDIT_TITLE_ID}/territories`)
      ) {
        return jsonOk({
          data: {
            id: "tr-us-1",
            titleId: EDIT_TITLE_ID,
            countryCode: "US",
            accessType: "svod",
            validFrom: "2026-12-13T00:00:00Z",
            validUntil: null,
            isAllowed: true,
          },
        });
      }
      if (
        method === "POST" &&
        url.includes(`/api/v1/admin/titles/${EDIT_TITLE_ID}/transition`)
      ) {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        version += 1;
        titleState = { ...titleState, editorialStatus: body.targetStatus, version };
        return jsonOk({
          data: { id: EDIT_TITLE_ID, editorialStatus: body.targetStatus, version },
        });
      }
      throw new Error(`Unexpected fetch ${method} ${url}`);
    });

    const { container } = render(
      <AdminProviders>
        <ContentEditPage />
      </AdminProviders>,
    );

    // CR-032: back link returns to the title's media library (series → TV Shows).
    const backLink = await screen.findByRole("link", { name: /Back to TV Shows/i });
    expect(backLink).toHaveAttribute("href", "/content/tv");
    expect(await screen.findByLabelText("Title *")).toHaveValue("Midnight Signal");

    // ---- Tab 1: Metadata ----
    const tablist = screen.getByRole("tablist", { name: "Edit media sections" });
    expect(within(tablist).getByRole("tab", { name: "Metadata" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(within(tablist).queryByRole("tab", { name: /& Cast/i })).not.toBeInTheDocument();

    // Row 1 col 2: portrait & landscape previews hydrate from stored metadata.
    expect(screen.getByAltText("Portrait poster preview")).toHaveAttribute(
      "src",
      "https://image.tmdb.org/t/p/w500/ms-poster.jpg",
    );
    expect(screen.getByAltText("Landscape backdrop preview")).toHaveAttribute(
      "src",
      "https://image.tmdb.org/t/p/w1280/ms-backdrop.jpg",
    );

    // Row 2: category list shows all nine categories (CR-036 added Categories & Collections).
    const categories = screen.getByRole("tablist", { name: "Metadata categories" });
    for (const label of [
      "Recommended Movies",
      "Cast",
      "Crew",
      "Categories",
      "Collections",
      "Genres",
      "Tags",
      "Additional Data",
      "Advertisement",
    ]) {
      expect(within(categories).getByRole("button", { name: new RegExp(label, "i") })).toBeInTheDocument();
    }

    // Recommended Movies: type-ahead search → removable chip.
    fireEvent.click(within(categories).getByRole("button", { name: /Recommended Movies/i }));
    fireEvent.change(screen.getByLabelText("Search movie titles"), { target: { value: "Solar" } });
    fireEvent.click(
      within(screen.getByTestId("metadata-category-recommended")).getByRole("button", { name: "Add" }),
    );
    expect(
      screen.getByRole("button", { name: `Remove ${"Solar Drift"}` }),
    ).toBeInTheDocument();

    // Cast: person directory search → chip.
    fireEvent.click(within(categories).getByRole("button", { name: /Cast/i }));
    expect(screen.getByText(/Kai Moon \(Cast\)/)).toBeInTheDocument();
    expect(screen.queryByText(/Aria Lin \(Creator\)/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search persons for cast"), { target: { value: "Nova" } });
    fireEvent.click(await screen.findByRole("button", { name: "Add to Cast" }));
    expect(screen.getByText(/Nova Ray \(Cast\)/)).toBeInTheDocument();

    // Crew: role input + person search → chip.
    fireEvent.click(within(categories).getByRole("button", { name: /Crew/i }));
    expect(screen.getByText(/Aria Lin \(Creator\)/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "Director" } });
    fireEvent.change(screen.getByLabelText("Search person"), { target: { value: "Nova" } });
    fireEvent.click(await screen.findByRole("button", { name: "Add to Crew" }));
    expect(screen.getByText(/Nova Ray \(Director\)/)).toBeInTheDocument();

    // CR-036 Categories: single dropdown (Person > Category pattern).
    // NOTE: /Categories/i also matches the "Cast" button's accessible name
    // path-wise? No — but getByRole name matching is substring; anchor it.
    fireEvent.click(within(categories).getByRole("button", { name: /^Categories(\s|$)/i }));
    fireEvent.change(await screen.findByLabelText(/^Category/), { target: { value: CATEGORY_ID } });
    expect(screen.getByLabelText(/^Category/)).toHaveValue(CATEGORY_ID);
    expect(
      within(screen.getByTestId("metadata-category-categories")).getByRole("link", {
        name: "Category",
      }),
    ).toHaveAttribute("href", "/content/categories");

    // CR-036 Collections: searchable checkbox list (Person > Tag pattern).
    fireEvent.click(within(categories).getByRole("button", { name: /^Collections(\s|$)/i }));
    expect(screen.getByLabelText(/Sci-Fi Essentials/)).not.toBeChecked();
    fireEvent.click(screen.getByLabelText(/Sci-Fi Essentials/));
    expect(screen.getByRole("button", { name: "Remove collection Sci-Fi Essentials" })).toBeInTheDocument();
    // CR-043: taxonomy links stay scoped to the title's library (series  tv).
    fireEvent.change(screen.getByLabelText("Search collections"), { target: { value: "zzzz" } });
    expect(
      within(screen.getByTestId("metadata-category-collections")).getByRole("link", {
        name: "Manage collections",
      }),
    ).toHaveAttribute("href", "/content/collections?from=tv");
    fireEvent.change(screen.getByLabelText("Search collections"), { target: { value: "" } });

    // CR-037 Genres: assign-only picker — managed genres are chips to add;
    // typing free text + Enter must NOT create a genre in the editor.
    fireEvent.click(within(categories).getByRole("button", { name: /Genres/i }));
    expect(
      within(screen.getByTestId("metadata-category-genres")).getByRole("link", {
        name: "Genres",
      }),
    ).toHaveAttribute("href", "/content/genres?from=tv");
    const genreInput = screen.getByLabelText("Search genres");
    fireEvent.change(genreInput, { target: { value: "Drama" } });
    fireEvent.keyDown(genreInput, { key: "Enter" });
    expect(screen.queryByText(/^Drama/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "+ Drama" }));
    expect(screen.getByText(/^Drama/)).toBeInTheDocument();

    // Tags: searchable chips sourced from the Tag page.
    fireEvent.click(within(categories).getByRole("button", { name: /Tags/i }));
    fireEvent.click(screen.getByRole("button", { name: "+ Action" }));
    expect(screen.getByRole("button", { name: "✓ Action" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Remove tag Action" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search tags"), { target: { value: "zzzz" } });
    expect(
      within(screen.getByTestId("metadata-category-tags")).getByRole("link", {
        name: "Manage tags",
      }),
    ).toHaveAttribute("href", "/content/tags?from=tv");
    fireEvent.change(screen.getByLabelText("Search tags"), { target: { value: "" } });

    // Additional Data pane: SEO, trailer, view count, IMDb, release date, toggles, related products.
    fireEvent.click(within(categories).getByRole("button", { name: /Additional Data/i }));
    fireEvent.change(screen.getByLabelText("SEO description"), {
      target: { value: "Midnight Signal SEO" },
    });
    fireEvent.change(screen.getByLabelText("Trailer link"), {
      target: { value: "https://example.com/trailer.mp4" },
    });
    fireEvent.change(screen.getByLabelText("View count"), { target: { value: "42" } });
    expect(screen.getByLabelText("IMDb ID (manual)")).toHaveValue("tt9999999");
    expect(screen.getByLabelText("Release date")).toHaveValue("2024-01-15");
    fireEvent.change(screen.getByLabelText("Related products (comma-separated IDs)"), {
      target: { value: "prod-1, prod-2" },
    });
    fireEvent.click(screen.getByLabelText("Notification"));
    fireEvent.click(screen.getByLabelText("Upcoming"));

    // Advertisement pane toggle.
    fireEvent.click(within(categories).getByRole("button", { name: /Advertisement/i }));
    fireEvent.click(screen.getByLabelText("Advertisement enabled for this title"));

    fireEvent.change(screen.getByLabelText("Excerpt"), { target: { value: "Short hook" } });
    fireEvent.change(screen.getByLabelText("Title *"), {
      target: { value: "Midnight Signal Director Cut" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Title Changes" }));
    expect(
      await screen.findByText(/Updated title Midnight Signal Director Cut \(v2\)/i),
    ).toBeInTheDocument();

    expect(patchBodies).toHaveLength(1);
    const patchBody = patchBodies[0]!;
    expect(patchBody.title).toBe("Midnight Signal Director Cut");
    expect(patchBody.metadata).toBeUndefined();
    // Rendered metadata fields are sent flat.
    expect(patchBody.imdbId).toBe("tt9999999");
    expect(patchBody.releaseDate).toBe("2024-01-15");
    expect(patchBody.posterUrl).toBe("https://image.tmdb.org/t/p/w500/ms-poster.jpg");
    expect(patchBody.backdropUrl).toBe("https://image.tmdb.org/t/p/w1280/ms-backdrop.jpg");
    expect(patchBody.seoDescription).toBe("Midnight Signal SEO");
    expect(patchBody.trailerUrl).toBe("https://example.com/trailer.mp4");
    expect(patchBody.viewCount).toBe(42);
    expect(patchBody.notificationEnabled).toBe(true);
    expect(patchBody.upcoming).toBe(true);
    expect(patchBody.adsEnabled).toBe(true);
    expect(patchBody.excerpt).toBe("Short hook");
    expect(patchBody.relatedProductIds).toEqual(["prod-1", "prod-2"]);
    expect(patchBody.tagIds).toEqual([TAG_ID]);
    expect(patchBody.categoryId).toBe(CATEGORY_ID);
    expect(patchBody.collectionIds).toEqual([COLLECTION_ID]);
    expect(patchBody.relatedTitleIds).toEqual([SOLAR_TITLE_ID]);
    expect(patchBody.genres).toEqual(["Sci-Fi", "Thriller", "Drama"]);
    expect(patchBody.castCrew).toEqual(
      expect.arrayContaining([
        { name: "Aria Lin", role: "Creator" },
        { name: "Kai Moon", role: "Cast" },
        { name: "Nova Ray", role: "Cast" },
        { name: "Nova Ray", role: "Director" },
      ]),
    );
    // Legacy TMDb-only fields are preserved server-side by omission.
    expect(patchBody.tmdbId).toBeUndefined();
    expect(patchBody.year).toBeUndefined();
    expect(patchBody.numberOfSeasons).toBeUndefined();
    expect(patchBody.networks).toBeUndefined();

    // ---- Tab 2: Media Assets & Quality (2-pane layout) ----
    fireEvent.click(screen.getByRole("tab", { name: /Media Assets/i }));
    expect(await screen.findByTestId("assets-pane-layout")).toBeInTheDocument();
    const assetNav = screen.getByRole("tablist", { name: "Media asset sections" });
    for (const label of [
      "General",
      "Video Source",
      "Audio Source",
      "Subtitles",
      "Posters / Backdrops / TV Artworks",
    ]) {
      expect(within(assetNav).getByRole("button", { name: label })).toBeInTheDocument();
    }

    // General: source options list, duration, censor rating, language chips.
    const general = screen.getByTestId("assets-section-general");
    expect(within(general).getByRole("radio", { name: "Upload" })).toBeChecked();
    fireEvent.click(within(general).getByRole("radio", { name: "Url" }));
    fireEvent.change(screen.getByLabelText("Link URL"), {
      target: { value: "https://cdn.example/stream.m3u8" },
    });
    fireEvent.click(screen.getByLabelText("Is it Affiliate url?"));
    fireEvent.change(screen.getByLabelText("Movie duration (minutes)"), { target: { value: "136" } });
    fireEvent.change(screen.getByLabelText("Censor rating"), { target: { value: "U/A" } });
    fireEvent.change(screen.getByLabelText("Add language"), {
      target: { value: "English, Hindi" },
    });
    fireEvent.click(within(general).getByRole("button", { name: "Add" }));
    expect(within(general).getByText(/English/)).toBeInTheDocument();
    expect(within(general).getByText(/Hindi/)).toBeInTheDocument();

    // Video Source: existing storage asset + multiple source form.
    fireEvent.click(within(assetNav).getByRole("button", { name: "Video Source" }));
    expect(await screen.findByText(/uploads\/midnight\/master\.mp4/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Name *"), { target: { value: "1080p Web-DL" } });
    fireEvent.change(screen.getByLabelText("URL *"), {
      target: { value: "https://cdn.example/1080.m3u8" },
    });
    fireEvent.change(screen.getByLabelText("Language"), { target: { value: "English" } });
    fireEvent.change(screen.getByLabelText("Quality"), { target: { value: "1080p" } });
    fireEvent.change(screen.getByLabelText("Download URL"), {
      target: { value: "https://cdn.example/download.mp4" },
    });
    fireEvent.click(screen.getByRole("button", { name: "+ Add Video Source" }));
    expect(screen.getByText("1080p Web-DL")).toBeInTheDocument();

    // Audio Source: add row, label, upload file via presigned flow.
    fireEvent.click(within(assetNav).getByRole("button", { name: "Audio Source" }));
    fireEvent.click(screen.getByRole("button", { name: "+ Add Audio Source" }));
    fireEvent.change(screen.getByLabelText("Audio Sources label"), { target: { value: "English 5.1" } });
    const audioFile = new File(["fake-audio-bytes"], "english.mp3", { type: "audio/mpeg" });
    fireEvent.change(screen.getByLabelText("Upload audio file"), { target: { files: [audioFile] } });
    expect((await screen.findAllByText(/english\.mp3/)).length).toBeGreaterThan(0);

    // Subtitles: add row + label.
    fireEvent.click(within(assetNav).getByRole("button", { name: "Subtitles" }));
    fireEvent.click(screen.getByRole("button", { name: "+ Add Subtitle" }));
    fireEvent.change(screen.getByLabelText("Subtitles label"), { target: { value: "English SRT" } });
    expect(screen.getByDisplayValue("English SRT")).toBeInTheDocument();

    // Posters / Backdrops / TV Artworks: upload option per item + preview.
    fireEvent.click(within(assetNav).getByRole("button", { name: "Posters / Backdrops / TV Artworks" }));
    fireEvent.change(screen.getByLabelText("Artwork kind"), { target: { value: "poster" } });
    fireEvent.change(screen.getByLabelText("Label"), { target: { value: "Main poster" } });
    const posterFile = new File(["fake-jpeg-bytes"], "poster.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Upload artwork file"), { target: { files: [posterFile] } });
    fireEvent.click(screen.getByRole("button", { name: "+ Add Artwork" }));
    expect(await screen.findByText("Main poster")).toBeInTheDocument();
    expect((await screen.findAllByText(/uploads\/midnight\/poster-poster\.jpg/)).length).toBeGreaterThan(0);

    // Presigned upload order: POST upload-url then PUT bytes to storage.
    const audioUploadIndex = uploadUrlBodies.findIndex((b) => b.kind === "audio");
    expect(audioUploadIndex).toBeGreaterThanOrEqual(0);
    expect(uploadUrlBodies[audioUploadIndex]).toMatchObject({
      titleId: EDIT_TITLE_ID,
      kind: "audio",
      filename: "english.mp3",
      byteSize: audioFile.size,
    });
    const posterUploadIndex = uploadUrlBodies.findIndex((b) => b.kind === "poster");
    expect(uploadUrlBodies[posterUploadIndex]).toMatchObject({
      titleId: EDIT_TITLE_ID,
      kind: "poster",
      filename: "poster.jpg",
      byteSize: posterFile.size,
    });
    const putCalls = fetchSpy.mock.calls.filter(
      ([u, i]) => resolveFetchUrl(u as RequestInfo).startsWith("http://localhost:9000/") && (i as RequestInit | undefined)?.method === "PUT",
    );
    expect(putCalls.length).toBeGreaterThanOrEqual(2);

    // Save Assets & Quality: single PATCH with source arrays.
    fireEvent.click(screen.getByRole("button", { name: /Save Assets & Quality/i }));
    await waitFor(() => expect(patchBodies).toHaveLength(2));
    const assetsBody = patchBodies[1]!;
    expect(assetsBody.assetSourceMode).toBe("url");
    expect(assetsBody.runtimeMinutes).toBe(136);
    expect(assetsBody.censorRating).toBe("U/A");
    expect(assetsBody.languages).toEqual(["en", "English", "Hindi"]);
    expect(assetsBody.thumbnailUrl).toBe("https://image.tmdb.org/t/p/w500/ms-poster.jpg");
    const savedVideos = assetsBody.videoSources as Array<Record<string, unknown>>;
    expect(savedVideos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "general",
          url: "https://cdn.example/stream.m3u8",
          isAffiliate: true,
        }),
        expect.objectContaining({ name: "1080p Web-DL", url: "https://cdn.example/1080.m3u8" }),
      ]),
    );
    expect(assetsBody.audioSources).toEqual([
      expect.objectContaining({ label: "English 5.1", fileName: "english.mp3" }),
    ]);
    expect(assetsBody.subtitleSources).toEqual([expect.objectContaining({ label: "English SRT" })]);
    expect(assetsBody.artworkSources).toEqual([
      expect.objectContaining({ kind: "poster", label: "Main poster" }),
    ]);
    expect(await screen.findByText(/Updated title Midnight Signal Director Cut \(v3\)/i)).toBeInTheDocument();

    // ---- Tab 3: Territory Rights ----
    fireEvent.click(screen.getByRole("tab", { name: /Territory Rights/i }));
    fireEvent.change(screen.getByLabelText("Territory country code"), { target: { value: "US" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Territory Right" }));
    expect(await screen.findByText(/Territory US \(svod\)/i)).toBeInTheDocument();

    // ---- Tab 4: Publishing & WF-001 ----
    fireEvent.click(screen.getByRole("tab", { name: /Publishing/i }));
    fireEvent.click(screen.getByRole("button", { name: "Submit Review" }));
    await waitFor(() => {
      expect(screen.getByText(/moved to review/i)).toBeInTheDocument();
    });

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  }, 20_000);

  it("deep-scan fix: ?section=publishing deep-link opens the Publishing tab and Arrow keys move between tabs", async () => {
    mockSectionParam = "publishing";
    signInContentEditor();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = resolveFetchUrl(input);
      if (url.includes(`/api/v1/admin/titles/${EDIT_TITLE_ID}/assets`)) {
        return jsonOk({ data: [] });
      }
      if (url.includes(`/api/v1/admin/titles/${EDIT_TITLE_ID}`)) {
        return jsonOk({
          data: {
            id: EDIT_TITLE_ID,
            slug: "midnight-signal",
            type: "series",
            title: "Midnight Signal",
            synopsis: "Noir sci-fi anthology",
            maturityRating: "tv14",
            genres: ["Sci-Fi", "Thriller"],
            castCrew: [{ name: "Aria Lin", role: "Creator" }],
            relatedTitleIds: [],
            editorialStatus: "draft",
            version: 1,
          },
        });
      }
      if (url.includes("/api/v1/admin/titles?")) {
        return jsonOk({ data: [], pagination: { total: 0, page: 1, limit: 100, pages: 0 } });
      }
      if (url.includes("/api/v1/admin/tags")) {
        return jsonOk({ data: [] });
      }
      throw new Error(`Unexpected fetch ${url}`);
    });

    render(
      <AdminProviders>
        <ContentEditPage />
      </AdminProviders>,
    );

    // Deep-linked tab is the selected one on first render.
    const publishingTab = await screen.findByRole("tab", { name: /Publishing/i });
    expect(publishingTab).toHaveAttribute("aria-selected", "true");
    expect(document.getElementById("panel-publishing")).toBeInTheDocument();

    // ArrowRight from Publishing wraps to Metadata and moves focus.
    const tablist = screen.getByRole("tablist", { name: /Edit media sections/i });
    fireEvent.keyDown(tablist, { key: "ArrowRight" });
    const metadataTab = screen.getByRole("tab", { name: "Metadata" });
    expect(metadataTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(metadataTab);

    // ArrowLeft wraps back to Publishing.
    fireEvent.keyDown(tablist, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: /Publishing/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
