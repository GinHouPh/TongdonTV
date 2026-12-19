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
    fireEvent.change(within(wizard).getByLabelText(/IMDb ID/i), {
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

    const body = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.body));
    expect(body.rows).toHaveLength(2);
    expect(body.rows[0]).toMatchObject({ slug: "the-matrix", type: "movie", title: "The Matrix" });
    expect(body.rows[0].genres).toEqual(["Action", "Sci-Fi"]);
  });
});
