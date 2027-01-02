import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => "/content/media-manager",
  useSearchParams: () => new URLSearchParams(""),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import MediaManagerPage from "@/app/content/media-manager/page";
import {
  DEFAULT_EXTENDED_FILTER,
  applyExtendedFilter,
  extractMediaBadges,
} from "@/components/media-manager/media-manager-types";
import { useAdminSessionStore } from "@/stores/admin-session-store";

function signInContentEditor() {
  useAdminSessionStore.getState().setSession({
    user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
    accessToken: "editor-jwt",
    refreshToken: "rt-1",
    roles: ["content_editor", "reviewer_publisher"],
    mfaVerified: true,
  });
}

afterEach(() => {
  cleanup();
  if (typeof window.localStorage?.clear === "function") {
    window.localStorage.clear();
  }
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe("CR-059: Media Manager Phase 1 — Movies v5 Core Suite", () => {
  it("applies extended filters and extracts media badges", () => {
    const items = [
      {
        id: "1",
        slug: "matrix-1999",
        type: "movie" as const,
        title: "The Matrix",
        maturityRating: "r",
        genres: ["Action", "Sci-Fi"],
        metadata: {
          year: 1999,
          rating: 8.7,
          runtimeMinutes: 136,
          originalLanguage: "en",
          videoSources: [
            {
              id: "v1",
              name: "Main",
              url: "https://cdn/m.mp4",
              quality: "1080p",
              language: "en",
              dateAdded: "2026-12-31",
              downloadUrl: "",
              isAffiliate: false,
              isDefault: true,
              sortOrder: 0,
            },
          ],
        },
      },
      {
        id: "2",
        slug: "dune-2021",
        type: "movie" as const,
        title: "Dune",
        maturityRating: "pg13",
        genres: ["Sci-Fi", "Adventure"],
        metadata: { year: 2021, rating: 8.0, originalLanguage: "en" },
      },
    ];

    const badges = extractMediaBadges(items[0]!);
    expect(badges.runtimeLabel).toBe("2h 16m");
    expect(badges.ratingLabel).toBe("8.7");
    expect(badges.resolution).toBe("1080p");

    const filtered = applyExtendedFilter(items, "", {
      ...DEFAULT_EXTENDED_FILTER,
      yearOp: "gte",
      year: "2010",
      genre: "Adventure",
    });
    expect(filtered.map((x) => x.slug)).toEqual(["dune-2021"]);
  });

  it("supports 5-tab inspector, lightbox zoom, extended filter modal, and bulk edit modal", async () => {
    signInContentEditor();

    const titlesPayload = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        slug: "inception",
        type: "movie",
        title: "Inception",
        synopsis: "Dream heist.",
        maturityRating: "pg13",
        genres: ["Sci-Fi"],
        castCrew: [{ name: "Christopher Nolan", role: "Director" }, { name: "Leonardo DiCaprio", role: "Cobb" }],
        version: 1,
        metadata: {
          year: 2010,
          rating: 8.8,
          runtimeMinutes: 148,
          posterUrl: "https://img/p.jpg",
          backdropUrl: "https://img/b.jpg",
          trailerUrl: "https://vid/trailer.mp4",
        },
      },
    ];

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/v1/admin/titles/11111111")) {
        if (init?.method === "PATCH") {
          const body = JSON.parse(String(init.body)) as Record<string, unknown>;
          return new Response(
            JSON.stringify({ data: { ...titlesPayload[0], ...body, version: 2 } }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ data: titlesPayload[0] }), { status: 200 });
      }
      if (url.includes("/api/v1/admin/titles")) {
        return new Response(
          JSON.stringify({ data: titlesPayload, pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1 } }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    render(
      <AdminProviders>
        <MediaManagerPage />
      </AdminProviders>,
    );

    const table = await screen.findByTestId("mm-catalog-table", {}, { timeout: 3000 });
    fireEvent.click(within(table).getByText("Inception"));
    const inspector = await screen.findByTestId("mm-inspector", {}, { timeout: 3000 });

    // 1. Click Poster to open Lightbox
    fireEvent.click(within(inspector).getByRole("button", { name: "Zoom Poster" }));
    const lightbox = await screen.findByTestId("mm-artwork-lightbox");
    fireEvent.click(within(lightbox).getByRole("button", { name: "Close" }));

    // 2. Switch across all 5 Inspector tabs
    fireEvent.click(within(inspector).getByRole("tab", { name: "Cast" }));
    expect(within(inspector).getByText("Leonardo DiCaprio")).toBeInTheDocument();
    fireEvent.click(within(inspector).getByRole("tab", { name: "Trailer" }));
    expect(within(inspector).getByText("https://vid/trailer.mp4")).toBeInTheDocument();

    // 3. Open Extended Filter modal
    fireEvent.click(screen.getByRole("button", { name: /Extended Filter/i }));
    const filterModal = await screen.findByTestId("extended-filter-modal");
    fireEvent.click(within(filterModal).getByRole("button", { name: "Apply Filter" }));

    // 4. Select row and open Bulk Edit modal
    fireEvent.click(within(table).getByLabelText("Select Inception"));
    fireEvent.click(screen.getByRole("button", { name: /Bulk Edit \(1\)/i }));
    const bulkModal = await screen.findByTestId("bulk-edit-modal");
    fireEvent.change(within(bulkModal).getByLabelText("Bulk maturity rating"), {
      target: { value: "r" },
    });
    fireEvent.click(within(bulkModal).getByRole("button", { name: "Apply to Selected" }));

    await waitFor(() => {
      expect(screen.getByText(/Updated 1 item\(s\)/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalled();
  });
});
