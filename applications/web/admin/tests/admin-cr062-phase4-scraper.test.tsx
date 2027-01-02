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
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe("CR-062: Media Manager Phase 4 — Search & Scrape + Image Chooser", () => {
  it("scrapes missing fields without overwriting existing title and chooses poster artwork", async () => {
    signInContentEditor();

    const titleId = "11111111-1111-4111-8111-111111111111";
    const movieRow = {
      id: titleId,
      slug: "inception",
      type: "movie",
      title: "Inception",
      synopsis: "",
      maturityRating: "pg13",
      version: 1,
      metadata: {},
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/v1/admin/titles/import/search")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                source: "tmdb",
                externalId: "27205",
                mediaType: "movie",
                title: "Inception (TMDb)",
                year: 2010,
                synopsis: "A thief steals secrets through dream-sharing.",
                posterUrl: "https://img/inception-tmdb.jpg",
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes(`/api/v1/admin/titles/${titleId}`)) {
        if (init?.method === "PATCH") {
          const body = JSON.parse(String(init.body)) as Record<string, unknown>;
          return new Response(
            JSON.stringify({ data: { ...movieRow, ...body, version: 2 } }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ data: movieRow }), { status: 200 });
      }
      if (url.includes("/api/v1/admin/titles")) {
        return new Response(
          JSON.stringify({
            data: [movieRow],
            pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
          }),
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

    // 1. Search & Scrape modal with "Do not overwrite existing data"
    fireEvent.click(screen.getByRole("button", { name: /Search & Scrape/i }));
    const scrapeModal = await screen.findByTestId("search-scrape-modal");
    fireEvent.click(within(scrapeModal).getByRole("button", { name: "Search" }));
    await within(scrapeModal).findByText("Inception (TMDb)");
    fireEvent.click(within(scrapeModal).getByRole("button", { name: "OK (Apply Scrape)" }));

    await waitFor(() => {
      expect(screen.getByText(/Saved "Inception"/i)).toBeInTheDocument();
    });

    // Verify existing title "Inception" was preserved while synopsis was filled
    const patchCall = fetchMock.mock.calls.find(
      ([u, i]) => String(u).includes(`/api/v1/admin/titles/${titleId}`) && i?.method === "PATCH",
    );
    expect(patchCall).toBeDefined();
    const patchBody = JSON.parse(String(patchCall![1]?.body)) as Record<string, unknown>;
    expect(patchBody.title).toBe("Inception");
    expect(patchBody.synopsis).toBe("A thief steals secrets through dream-sharing.");

    // 2. Visual Image Chooser from Artwork tab
    fireEvent.click(within(inspector).getByRole("tab", { name: "Artwork" }));
    fireEvent.click(within(inspector).getByRole("button", { name: "Choose Poster" }));
    const chooser = await screen.findByTestId("image-chooser-modal");
    const grid = await within(chooser).findByTestId("image-chooser-grid");
    fireEvent.click(within(grid).getByRole("button", { name: /Pick artwork from Inception/i }));
    fireEvent.click(within(chooser).getByRole("button", { name: "OK (Use Selected Image)" }));

    await waitFor(() => {
      expect(screen.queryByTestId("image-chooser-modal")).not.toBeInTheDocument();
    });
  });
});
