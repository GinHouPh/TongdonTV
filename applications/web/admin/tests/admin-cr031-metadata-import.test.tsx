import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => "/content",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import ContentStudioPage from "@/app/content/page";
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

const EMPTY_LIBRARY = {
  data: [],
  pagination: { total: 0, page: 1, limit: 50, pages: 0 },
};

describe("CR-031 TMDb/OMDb Import Metadata card on Content Studio", () => {
  it("searches TMDb, imports a result as draft, refreshes the library, and passes axe-core", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    // 1: initial library load
    fetchSpy.mockResolvedValueOnce(json(EMPTY_LIBRARY));
    // 2: metadata search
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
    // 3: import
    fetchSpy.mockResolvedValueOnce(
      json(
        {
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
        },
        201,
      ),
    );
    // 4: library refresh after import
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            id: "33333333-3333-4333-8333-333333333333",
            slug: "the-matrix",
            type: "movie",
            title: "The Matrix",
            maturityRating: "r",
            genres: ["Action"],
            editorialStatus: "draft",
            version: 1,
          },
        ],
        pagination: { total: 1, page: 1, limit: 50, pages: 1 },
      }),
    );

    const { container } = render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    const card = await screen.findByTestId("metadata-import-card");
    expect(within(card).getByLabelText(/Metadata source/i)).toBeInTheDocument();

    fireEvent.change(within(card).getByLabelText(/Metadata search query/i), {
      target: { value: "The Matrix" },
    });
    fireEvent.click(within(card).getByRole("button", { name: /Search Metadata/i }));

    const results = await within(card).findByTestId("metadata-import-results");
    expect(within(results).getAllByText(/The Matrix/).length).toBeGreaterThan(0);

    const searchCall = fetchSpy.mock.calls[1];
    expect(String(searchCall?.[0])).toContain("/api/v1/admin/titles/import/search");
    expect(JSON.parse(String((searchCall?.[1] as RequestInit)?.body))).toMatchObject({
      source: "tmdb",
      query: "The Matrix",
    });

    fireEvent.click(within(results).getByRole("button", { name: /Import as Draft.*The Matrix/i }));

    await waitFor(() => expect(screen.getByText(/Created draft title The Matrix/i)).toBeInTheDocument());

    const importCall = fetchSpy.mock.calls[2];
    expect(String(importCall?.[0])).toContain("/api/v1/admin/titles/import");
    expect(JSON.parse(String((importCall?.[1] as RequestInit)?.body))).toMatchObject({
      source: "tmdb",
      externalId: "603",
      mediaType: "movie",
    });

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it("imports directly by OMDb IMDb id", async () => {
    signInContentEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(json(EMPTY_LIBRARY));
    fetchSpy.mockResolvedValueOnce(
      json(
        {
          data: {
            id: "44444444-4444-4444-8444-444444444444",
            slug: "the-matrix",
            type: "movie",
            parentTitleId: null,
            title: "The Matrix",
            synopsis: "A hacker learns the truth.",
            maturityRating: "r",
            genres: ["Action", "Sci-Fi"],
            castCrew: [],
            relatedTitleIds: [],
            editorialStatus: "draft",
            publishAt: null,
            version: 1,
            importedFrom: { source: "omdb", externalId: "tt0133093" },
          },
        },
        201,
      ),
    );
    fetchSpy.mockResolvedValueOnce(json(EMPTY_LIBRARY));

    const { container } = render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    const card = await screen.findByTestId("metadata-import-card");
    fireEvent.change(within(card).getByLabelText(/Metadata source/i), {
      target: { value: "omdb" },
    });
    fireEvent.change(within(card).getByLabelText(/IMDb ID/i), {
      target: { value: "tt0133093" },
    });
    fireEvent.click(within(card).getByRole("button", { name: /Import by IMDb ID/i }));

    await waitFor(() => expect(screen.getByText(/Created draft title The Matrix/i)).toBeInTheDocument());

    const importCall = fetchSpy.mock.calls[1];
    expect(JSON.parse(String((importCall?.[1] as RequestInit)?.body))).toMatchObject({
      source: "omdb",
      externalId: "tt0133093",
    });

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  });
});
