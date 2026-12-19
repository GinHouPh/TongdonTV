import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => "/content/import",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import ContentImportPage from "@/app/content/import/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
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

describe("CR-032 import wizards on /content/import (TASK-097)", () => {
  it("TMDb wizard: search -> review -> confirm import creates a draft; axe 0", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            source: "tmdb",
            externalId: "603",
            mediaType: "movie",
            title: "The Matrix",
            year: 1999,
            synopsis: "A hacker learns the truth.",
            posterUrl: "https://image.tmdb.org/t/p/w500/matrix.jpg",
          },
        ],
      }),
    );
    fetchSpy.mockResolvedValueOnce(json(CREATED, 201));

    const { container } = render(
      <AdminProviders>
        <ContentImportPage />
      </AdminProviders>,
    );

    const wizard = await screen.findByTestId("tmdb-import-wizard");
    fireEvent.change(within(wizard).getByLabelText(/Search TMDb by title/i), {
      target: { value: "The Matrix" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Search TMDb/i }));

    const results = await within(wizard).findByTestId("metadata-import-results");
    expect(within(results).getAllByText(/The Matrix/).length).toBeGreaterThan(0);

    fireEvent.click(within(results).getByRole("button", { name: /Review The Matrix/i }));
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
  });

  it("OMDb wizard: direct IMDb-id import creates a draft", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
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

    render(
      <AdminProviders>
        <ContentImportPage />
      </AdminProviders>,
    );

    fireEvent.click(await screen.findByRole("tab", { name: /OMDb Import/i }));
    const wizard = await screen.findByTestId("omdb-import-wizard");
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
  });

  it("bulk-imports TMDb ids from the textbox with per-id results", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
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

    render(
      <AdminProviders>
        <ContentImportPage />
      </AdminProviders>,
    );

    const wizard = await screen.findByTestId("tmdb-import-wizard");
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
    // Deduped: the bare 603 and movie:603 collapse into one entry that
    // keeps the explicit movie hint (603 ≠ tv:1399).
    expect(JSON.parse(String((bulkCall?.[1] as RequestInit)?.body))).toEqual({
      source: "tmdb",
      items: [
        { externalId: "603", mediaType: "movie" },
        { externalId: "1399", mediaType: "series" },
        { externalId: "999999" },
      ],
    });
  });

  it("bulk import rejects malformed IMDb ids before submitting", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    render(
      <AdminProviders>
        <ContentImportPage />
      </AdminProviders>,
    );

    fireEvent.click(await screen.findByRole("tab", { name: /OMDb Import/i }));
    const wizard = await screen.findByTestId("omdb-import-wizard");
    fireEvent.change(within(wizard).getByLabelText(/IMDb IDs/i), {
      target: { value: "tt0133093\nnot-an-id" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Import IMDb IDs/i }));

    await waitFor(() =>
      expect(screen.getByText(/is not an IMDb id/i)).toBeInTheDocument(),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("CSV wizard: paste -> preview -> import sends normalized rows and shows per-row results", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          { index: 0, slug: "the-matrix", status: "created", titleId: "33333333-3333-4333-8333-333333333333" },
          { index: 1, slug: "the-matrix", status: "error", error: "DUPLICATE_SLUG" },
        ],
      }),
    );

    render(
      <AdminProviders>
        <ContentImportPage />
      </AdminProviders>,
    );

    fireEvent.click(await screen.findByRole("tab", { name: /CSV Import/i }));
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
    // Deep-scan fix: created rows link straight to the draft edit page.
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

  it("CSV wizard: preview rejects over-long fields and >500 rows before submit", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    render(
      <AdminProviders>
        <ContentImportPage />
      </AdminProviders>,
    );

    fireEvent.click(await screen.findByRole("tab", { name: /CSV Import/i }));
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
    expect(fetchSpy).not.toHaveBeenCalled();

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
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("CSV wizard: multi-line quoted synopsis parses as one row", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          { index: 0, slug: "multi-line", status: "created", titleId: "33333333-3333-4333-8333-333333333333" },
        ],
      }),
    );

    render(
      <AdminProviders>
        <ContentImportPage />
      </AdminProviders>,
    );

    fireEvent.click(await screen.findByRole("tab", { name: /CSV Import/i }));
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

  it("deep-scan fix: created metadata draft links to /content/{id}", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(json(CREATED, 201));

    render(
      <AdminProviders>
        <ContentImportPage />
      </AdminProviders>,
    );

    fireEvent.click(await screen.findByRole("tab", { name: /OMDb Import/i }));
    const wizard = await screen.findByTestId("omdb-import-wizard");
    fireEvent.change(within(wizard).getByLabelText(/^IMDb ID$/i), {
      target: { value: "tt0133093" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Import by IMDb ID/i }));

    const link = await screen.findByTestId("created-draft-link");
    expect(within(link).getByRole("link")).toHaveAttribute(
      "href",
      "/content/33333333-3333-4333-8333-333333333333",
    );
  });

  it("deep-scan fix: TMDb search state does not leak into the OMDb wizard", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            source: "tmdb",
            externalId: "603",
            mediaType: "movie",
            title: "The Matrix",
            year: 1999,
            synopsis: "A hacker learns the truth.",
            posterUrl: null,
          },
        ],
      }),
    );

    render(
      <AdminProviders>
        <ContentImportPage />
      </AdminProviders>,
    );

    const tmdbWizard = await screen.findByTestId("tmdb-import-wizard");
    fireEvent.change(within(tmdbWizard).getByLabelText(/Search TMDb by title/i), {
      target: { value: "The Matrix" },
    });
    fireEvent.click(within(tmdbWizard).getByRole("button", { name: /Search TMDb/i }));
    await within(tmdbWizard).findByTestId("metadata-import-results");

    // Switching wizards keeps sources isolated: no TMDb results under OMDb.
    fireEvent.click(await screen.findByRole("tab", { name: /OMDb Import/i }));
    const omdbWizard = await screen.findByTestId("omdb-import-wizard");
    expect(within(omdbWizard).queryByTestId("metadata-import-results")).not.toBeInTheDocument();
    expect(within(omdbWizard).getByLabelText(/Search OMDb by title/i)).toHaveValue("");
  });
});
