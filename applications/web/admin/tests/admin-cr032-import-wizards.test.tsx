import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

let currentPathname = "/content";
let currentSearch = "";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => currentPathname,
  useSearchParams: () => new URLSearchParams(currentSearch),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import ImportWizardPage from "@/app/content/import-wizard/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
  currentPathname = "/content";
  currentSearch = "";
});

const LIBRARY_BY_PATHNAME: Record<string, string> = {
  "/content": "movies",
  "/content/tv": "tv",
  "/content/live": "live",
  "/content/videos": "videos",
  "/content/shorts": "shorts",
};

/** Render the standalone import page scoped to the current library (Movies by
 *  default) and switch it to the requested source tab. The import page makes
 *  no titles fetch, so the first fetch call is the wizard's own request. */
async function renderLibraryImport(source: "tmdb" | "omdb" | "csv") {
  signInContentEditor();
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  const libraryId = LIBRARY_BY_PATHNAME[currentPathname] ?? "movies";
  currentSearch = `library=${libraryId}${source !== "tmdb" ? `&source=${source}` : ""}`;
  const utils = render(
    <AdminProviders>
      <ImportWizardPage />
    </AdminProviders>,
  );
  const section = await screen.findByTestId("library-import-section");
  if (source !== "tmdb") {
    fireEvent.click(
      within(section).getByRole("tab", {
        name: source === "omdb" ? /^OMDb$/i : /^CSV$/i,
      }),
    );
  }
  return { ...utils, fetchSpy, section };
}

function signInContentEditor() {
  useAdminSessionStore.getState().setSession({
    user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
    accessToken: "editor-jwt",
    refreshToken: "rt-1",
    roles: ["content_editor", "reviewer_publisher"],
    mfaVerified: true,
  });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const CREATED = {
  data: {
    id: "33333333-3333-4333-8333-333333333333",
    slug: "the-matrix",
    type: "movie",
    parentTitleId: null,
    title: "The Matrix",
    synopsis: "A hacker learns the truth.",
    maturityRating: "r",
    genres: ["Action"],
    castCrew: [],
    relatedTitleIds: [],
    editorialStatus: "draft",
    publishAt: null,
    version: 1,
    importedFrom: { source: "tmdb", externalId: "603", imdbId: "tt0133093" },
  },
};

const MATRIX_RESULT = {
  source: "tmdb",
  externalId: "603",
  mediaType: "movie",
  title: "The Matrix",
  year: 1999,
  synopsis: "A hacker learns the truth.",
  posterUrl: "https://image.tmdb.org/t/p/w500/matrix.jpg",
};

describe("per-library import (Content Studio > library > Import)", () => {
  it("Movies library: title search -> table results -> confirm import creates a draft; axe 0", async () => {
    const { container, fetchSpy } = await renderLibraryImport("tmdb");
    fetchSpy.mockResolvedValueOnce(json({ data: [MATRIX_RESULT] }));
    fetchSpy.mockResolvedValueOnce(json(CREATED, 201));

    const wizard = await screen.findByTestId("tmdb-import-wizard");
    // No big "Import Content" header block on the import page either.
    expect(screen.queryByText("Import Content")).not.toBeInTheDocument();

    fireEvent.change(within(wizard).getByLabelText(/Search TMDb by title/i), {
      target: { value: "The Matrix" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Search TMDb/i }));

    const table = await within(wizard).findByTestId("metadata-import-results-table");
    expect(within(table).getByText(/The Matrix/)).toBeInTheDocument();
    expect(within(table).getByText(/Movie/)).toBeInTheDocument();
    expect(within(table).getByLabelText(/Select all results/i)).toBeInTheDocument();

    fireEvent.click(within(table).getByRole("button", { name: /^Import$/i }));
    const dialog = await screen.findByTestId("import-confirm-dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Confirm Import The Matrix/i }));

    await waitFor(() =>
      expect(screen.getByText(/Created draft title The Matrix/i)).toBeInTheDocument(),
    );
    expect(JSON.parse(String((fetchSpy.mock.calls[1]?.[1] as RequestInit)?.body))).toMatchObject({
      source: "tmdb",
      externalId: "603",
      mediaType: "movie",
    });

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  }, 30000);

  it("Movies library: view modes switch between table, list and cards", async () => {
    const { fetchSpy } = await renderLibraryImport("tmdb");
    fetchSpy.mockResolvedValueOnce(json({ data: [MATRIX_RESULT] }));

    const wizard = await screen.findByTestId("tmdb-import-wizard");
    fireEvent.change(within(wizard).getByLabelText(/Search TMDb by title/i), {
      target: { value: "The Matrix" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Search TMDb/i }));
    await within(wizard).findByTestId("metadata-import-results-table");

    fireEvent.click(within(wizard).getByRole("button", { name: /^List$/i }));
    expect(await within(wizard).findByTestId("metadata-import-results-list")).toBeInTheDocument();

    fireEvent.click(within(wizard).getByRole("button", { name: /^Cards$/i }));
    expect(await within(wizard).findByTestId("metadata-import-results-cards")).toBeInTheDocument();

    fireEvent.click(within(wizard).getByRole("button", { name: /^Table$/i }));
    expect(await within(wizard).findByTestId("metadata-import-results-table")).toBeInTheDocument();
  });

  it("Movies library: select-all + import selected sends a scoped bulk import (series result hidden)", async () => {
    const { fetchSpy } = await renderLibraryImport("tmdb");
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          MATRIX_RESULT,
          {
            source: "tmdb",
            externalId: "1399",
            mediaType: "series",
            title: "Game of Thrones",
            year: 2011,
            synopsis: "Nine noble families wage war.",
            posterUrl: null,
          },
        ],
      }),
    );
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          { externalId: "603", status: "created", titleId: "55555555-5555-4555-8555-555555555555", slug: "the-matrix" },
        ],
      }),
    );

    const wizard = await screen.findByTestId("tmdb-import-wizard");
    fireEvent.change(within(wizard).getByLabelText(/Search TMDb by title/i), {
      target: { value: "Matrix" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Search TMDb/i }));
    const table = await within(wizard).findByTestId("metadata-import-results-table");

    // Library scope: the series result is hidden (1 of 2), only the movie can
    // be selected/imported from the Movies library.
    expect(within(wizard).getByText(/1 result\(s\) outside the Movies library were hidden/i)).toBeInTheDocument();
    expect(within(table).queryByText(/Game of Thrones/)).not.toBeInTheDocument();

    fireEvent.click(within(table).getByLabelText(/Select all results/i));
    fireEvent.click(within(table).getByRole("button", { name: /Import Selected \(1\)/i }));

    await waitFor(() =>
      expect(screen.getByText(/Imported 1 of 1 selected title/i)).toBeInTheDocument(),
    );
    // calls[0]=search, calls[1]=bulk import
    const bulkBody = JSON.parse(String((fetchSpy.mock.calls[1]?.[1] as RequestInit)?.body));
    expect(bulkBody).toEqual({
      source: "tmdb",
      items: [{ externalId: "603", mediaType: "movie" }],
    });
  });

  it("TV Shows library: no Movie/TV Show tab; Title search is pinned to series (library scope)", async () => {
    currentPathname = "/content/tv";
    const { fetchSpy } = await renderLibraryImport("tmdb");
    fetchSpy.mockResolvedValueOnce(json({ data: [] }));

    const wizard = await screen.findByTestId("tmdb-import-wizard");
    // Separate Movies/TV import pages: the mixed Movie/TV Show tab is gone.
    expect(within(wizard).queryByRole("tab", { name: /Movie \/ TV Show/i })).not.toBeInTheDocument();
    fireEvent.change(within(wizard).getByLabelText(/Search TMDb by title/i), {
      target: { value: "Matrix" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Search TMDb/i }));

    // calls[0]=search. Library scope pins mediaType.
    await waitFor(() => expect(fetchSpy.mock.calls.length).toBeGreaterThan(0));
    expect(JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.body))).toMatchObject({
      source: "tmdb",
      query: "Matrix",
      mediaType: "series",
    });
  });

  it("Movies library: ID tab imports a single numeric id (media type locked to Movie)", async () => {
    const { fetchSpy } = await renderLibraryImport("tmdb");
    fetchSpy.mockResolvedValueOnce(json(CREATED, 201));

    const wizard = await screen.findByTestId("tmdb-import-wizard");
    fireEvent.click(within(wizard).getByRole("tab", { name: /^ID$/i }));
    fireEvent.change(within(wizard).getByLabelText(/^TMDb ID$/i), {
      target: { value: "603" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Import by TMDb ID/i }));

    await waitFor(() =>
      expect(screen.getByText(/Created draft title The Matrix/i)).toBeInTheDocument(),
    );
    expect(JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.body))).toMatchObject({
      source: "tmdb",
      externalId: "603",
      mediaType: "movie",
    });
  });

  it("Movies library > OMDb tab: ID tab imports a single IMDb id and links the draft", async () => {
    const { fetchSpy } = await renderLibraryImport("omdb");
    fetchSpy.mockResolvedValueOnce(
      json(
        {
          data: {
            ...CREATED.data,
            importedFrom: { source: "omdb", externalId: "tt0133093" },
          },
        },
        201,
      ),
    );

    const wizard = await screen.findByTestId("omdb-import-wizard");
    fireEvent.click(within(wizard).getByRole("tab", { name: /^ID$/i }));
    fireEvent.change(within(wizard).getByLabelText(/^IMDb ID$/i), {
      target: { value: "tt0133093" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Import by IMDb ID/i }));

    await waitFor(() =>
      expect(screen.getByText(/Created draft title The Matrix/i)).toBeInTheDocument(),
    );
    expect(JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.body))).toMatchObject({
      source: "omdb",
      externalId: "tt0133093",
    });
    expect(screen.getByTestId("created-draft-links")).toBeInTheDocument();
  });

  it("bulk-imports TMDb ids from the Bulk tab textbox with per-id results (library-scoped)", async () => {
    const { fetchSpy } = await renderLibraryImport("tmdb");
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            externalId: "603",
            status: "created",
            titleId: "55555555-5555-4555-8555-555555555555",
            slug: "the-matrix",
          },
          { externalId: "999999", status: "error", error: "TMDb title not found" },
        ],
      }),
    );

    const wizard = await screen.findByTestId("tmdb-import-wizard");
    fireEvent.click(within(wizard).getByRole("tab", { name: /Bulk Import by ID/i }));
    fireEvent.change(within(wizard).getByLabelText(/TMDb IDs/i), {
      target: { value: "603\nmovie:603\ntv:1399\n999999" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Import TMDb IDs/i }));

    await waitFor(() =>
      expect(screen.getByText(/Bulk TMDB import complete: 1 created, 1 failed/i)).toBeInTheDocument(),
    );
    const results = within(wizard).getByTestId("tmdb-bulk-results");
    expect(within(results).getByText(/Open draft/i)).toBeInTheDocument();
    expect(within(results).getByText(/TMDb title not found/)).toBeInTheDocument();

    const bulkCall = fetchSpy.mock.calls[0];
    expect(String(bulkCall?.[0])).toContain("/api/v1/admin/titles/import/bulk");
    // Deduped and library-scoped: every id is pinned to "movie" for Movies.
    expect(JSON.parse(String((bulkCall?.[1] as RequestInit)?.body))).toEqual({
      source: "tmdb",
      items: [
        { externalId: "603", mediaType: "movie" },
        { externalId: "1399", mediaType: "movie" },
        { externalId: "999999", mediaType: "movie" },
      ],
    });
  });

  it("bulk import rejects malformed IMDb ids before submitting", async () => {
    const { fetchSpy } = await renderLibraryImport("omdb");

    const wizard = await screen.findByTestId("omdb-import-wizard");
    fireEvent.click(within(wizard).getByRole("tab", { name: /Bulk Import by IMDb ID/i }));
    fireEvent.change(within(wizard).getByLabelText(/IMDb IDs/i), {
      target: { value: "tt0133093\nnot-an-id" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Import IMDb IDs/i }));

    await waitFor(() =>
      expect(screen.getByText(/is not an IMDb id/i)).toBeInTheDocument(),
    );
    // No import was submitted.
    expect(fetchSpy.mock.calls.length).toBe(0);
  });

  it("Movies library > CSV tab: paste -> preview -> import sends normalized rows and shows per-row results", async () => {
    const { fetchSpy } = await renderLibraryImport("csv");
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          { index: 0, slug: "the-matrix", status: "created", titleId: "33333333-3333-4333-8333-333333333333" },
          { index: 1, slug: "the-matrix", status: "error", error: "DUPLICATE_SLUG" },
        ],
      }),
    );

    const wizard = await screen.findByTestId("csv-import-wizard");
    fireEvent.change(within(wizard).getByLabelText(/paste CSV content/i), {
      target: {
        value:
          "slug,type,title,maturityRating,synopsis,genres\nthe-matrix,movie,The Matrix,r,A hacker learns the truth.,Action;Sci-Fi\nthe-matrix,movie,The Matrix,r,,Action",
      },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Preview CSV/i }));

    const preview = await within(wizard).findByTestId("csv-preview");
    expect(within(preview).getByText(/2 valid row/)).toBeInTheDocument();

    fireEvent.click(within(preview).getByRole("button", { name: /Import 2 Title/i }));

    const results = await within(wizard).findByTestId("csv-import-results");
    expect(within(results).getByText(/the-matrix: created/)).toBeInTheDocument();
    expect(within(results).getByText(/DUPLICATE_SLUG/)).toBeInTheDocument();
    // Created rows link straight to the draft edit page.
    const draftLink = within(results).getByRole("link", { name: /Open draft/i });
    expect(draftLink).toHaveAttribute(
      "href",
      "/content/33333333-3333-4333-8333-333333333333",
    );

    const body = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.body));
    expect(body.rows).toHaveLength(2);
    expect(body.rows[0]).toMatchObject({ slug: "the-matrix", type: "movie", title: "The Matrix" });
    expect(body.rows[0].genres).toEqual(["Action", "Sci-Fi"]);
  });

  it("Live TV library is CSV-only: no provider tabs; CSV import rejects rows outside the live_tv type", async () => {
    currentPathname = "/content/live";
    const { fetchSpy } = await renderLibraryImport("csv");

    const wizard = await screen.findByTestId("csv-import-wizard");
    // Only the CSV tab exists — TMDb/OMDb have no live catalog, so the page
    // hides the provider tabs entirely instead of showing a dead-end notice.
    const section = screen.getByTestId("library-import-section");
    expect(within(section).queryByRole("tab", { name: /^TMDb$/i })).not.toBeInTheDocument();
    expect(within(section).queryByRole("tab", { name: /^OMDb$/i })).not.toBeInTheDocument();
    expect(
      screen.queryByText(/TMDb and OMDb do not catalog this library/i),
    ).toBeInTheDocument();

    fireEvent.change(within(wizard).getByLabelText(/paste CSV content/i), {
      target: {
        value:
          "slug,type,title,maturityRating,channelNumber,streamUrl\nthe-matrix,movie,The Matrix,r,,\nnews-24,live_tv,News 24,pg,101,https://streams.example.com/news24/index.m3u8",
      },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Preview CSV/i }));

    const preview = await within(wizard).findByTestId("csv-preview");
    expect(
      within(preview).getByText(/type "movie" is outside this library \(allowed: live_tv\)/i),
    ).toBeInTheDocument();
    expect(within(preview).getByText(/1 valid row/)).toBeInTheDocument();
    // Nothing submitted.
    expect(fetchSpy.mock.calls.length).toBe(0);
  });

  it("Videos and Shorts are CSV-only too (no TMDb/OMDb tabs)", async () => {
    for (const pathname of ["/content/videos", "/content/shorts"]) {
      cleanup();
      currentPathname = pathname;
      await renderLibraryImport("csv");
      const section = screen.getByTestId("library-import-section");
      expect(within(section).queryByRole("tab", { name: /^TMDb$/i })).not.toBeInTheDocument();
      expect(within(section).queryByRole("tab", { name: /^OMDb$/i })).not.toBeInTheDocument();
      expect(await screen.findByTestId("csv-import-wizard")).toBeInTheDocument();
    }
  });

  it("every library's sample CSV parses cleanly in the CSV wizard preview", async () => {
    for (const pathname of Object.keys(LIBRARY_BY_PATHNAME)) {
      cleanup();
      currentPathname = pathname;
      await renderLibraryImport("csv");

      const wizard = await screen.findByTestId("csv-import-wizard");
      fireEvent.click(within(wizard).getByRole("button", { name: /Use sample CSV/i }));

      const preview = await within(wizard).findByTestId("csv-preview");
      expect(within(preview).queryByText(/Row \d+:/)).not.toBeInTheDocument();
      expect(within(preview).getByText(/valid row\(s\) ready to import/)).toBeInTheDocument();
    }
  });

  it("Movies library > CSV tab: preview rejects over-long fields and >500 rows before submit", async () => {
    const { fetchSpy } = await renderLibraryImport("csv");

    const wizard = await screen.findByTestId("csv-import-wizard");

    // Over-long slug (>160) is flagged in preview; the valid row stays importable.
    fireEvent.change(within(wizard).getByLabelText(/paste CSV content/i), {
      target: {
        value: `slug,type,title,maturityRating\n${"x".repeat(161)},movie,Too Long,pg13\ngood-slug,movie,Good,pg13`,
      },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Preview CSV/i }));

    const preview = await within(wizard).findByTestId("csv-preview");
    expect(within(preview).getByText(/Row 2: slug exceeds 160 characters/)).toBeInTheDocument();
    expect(within(preview).getByText(/1 valid row/)).toBeInTheDocument();
    // No import submitted.
    expect(fetchSpy.mock.calls.length).toBe(0);

    // >500 rows is rejected in preview with no importable rows.
    const manyRows = Array.from({ length: 501 }, (_, i) => `bulk-${i},movie,Bulk ${i},pg13`).join(
      "\n",
    );
    fireEvent.change(within(wizard).getByLabelText(/paste CSV content/i), {
      target: { value: `slug,type,title,maturityRating\n${manyRows}` },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Preview CSV/i }));

    expect(within(preview).getByText(/maximum is 500 per import/)).toBeInTheDocument();
    expect(within(wizard).queryByRole("button", { name: /Import \d+ Title/i })).not.toBeInTheDocument();
    expect(fetchSpy.mock.calls.length).toBe(0);
  });

  it("Movies library > CSV tab: multi-line quoted synopsis parses as one row", async () => {
    const { fetchSpy } = await renderLibraryImport("csv");
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          { index: 0, slug: "multi-line", status: "created", titleId: "33333333-3333-4333-8333-333333333333" },
        ],
      }),
    );

    const wizard = await screen.findByTestId("csv-import-wizard");
    fireEvent.change(within(wizard).getByLabelText(/paste CSV content/i), {
      target: {
        value:
          'slug,type,title,maturityRating,synopsis\nmulti-line,movie,Multi Line,pg13,"Line one\nLine two, with comma"',
      },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Preview CSV/i }));

    const preview = await within(wizard).findByTestId("csv-preview");
    expect(within(preview).getByText(/1 valid row/)).toBeInTheDocument();

    fireEvent.click(within(preview).getByRole("button", { name: /Import 1 Title/i }));
    await within(wizard).findByTestId("csv-import-results");

    const body = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.body));
    expect(body.rows).toHaveLength(1);
    expect(body.rows[0].synopsis).toContain("Line one");
    expect(body.rows[0].synopsis).toContain("Line two, with comma");
  });
});
