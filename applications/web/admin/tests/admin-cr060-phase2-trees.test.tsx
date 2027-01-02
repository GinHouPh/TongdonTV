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

let currentSearch = "";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => "/content/media-manager",
  useSearchParams: () => new URLSearchParams(currentSearch),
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
  currentSearch = "";
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe("CR-060: Media Manager Phase 2 — TV Hierarchy & Movie Sets Trees", () => {
  it("expands Series -> Season -> Episode tree and selects an episode into the inspector", async () => {
    signInContentEditor();

    const seriesId = "11111111-1111-4111-8111-111111111111";
    const seasonId = "22222222-2222-4222-8222-222222222222";
    const episodeId = "33333333-3333-4333-8333-333333333333";

    const seriesRow = {
      id: seriesId,
      slug: "breaking-bad",
      type: "series",
      title: "Breaking Bad",
      maturityRating: "tvma",
      version: 1,
      metadata: { year: 2008 },
    };
    const seasonRow = {
      id: seasonId,
      slug: "breaking-bad-s1",
      type: "season",
      parentTitleId: seriesId,
      seasonNumber: 1,
      title: "Season 1",
      maturityRating: "tvma",
      version: 1,
      metadata: { year: 2008 },
    };
    const episodeRow = {
      id: episodeId,
      slug: "breaking-bad-s1e1",
      type: "episode",
      parentTitleId: seasonId,
      seasonNumber: 1,
      episodeNumber: 1,
      title: "Pilot",
      synopsis: "Walter White begins.",
      maturityRating: "tvma",
      version: 1,
      metadata: { year: 2008 },
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes(`/api/v1/admin/titles/${seriesId}/hierarchy`)) {
        return new Response(
          JSON.stringify({
            data: {
              series: seriesRow,
              seasons: [{ ...seasonRow, episodes: [episodeRow] }],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes(`/api/v1/admin/titles/${episodeId}`)) {
        return new Response(JSON.stringify({ data: episodeRow }), { status: 200 });
      }
      if (url.includes(`/api/v1/admin/titles/${seriesId}`)) {
        return new Response(JSON.stringify({ data: seriesRow }), { status: 200 });
      }
      if (url.includes("/api/v1/admin/titles")) {
        return new Response(
          JSON.stringify({
            data: [seriesRow],
            pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    currentSearch = "tab=tv";
    render(
      <AdminProviders>
        <MediaManagerPage />
      </AdminProviders>,
    );

    const tree = await screen.findByTestId("mm-tv-tree");
    expect(within(tree).getByText("Breaking Bad")).toBeInTheDocument();

    // Expand Series -> Season -> Episode
    fireEvent.click(within(tree).getByRole("button", { name: "Expand Breaking Bad" }));
    await screen.findByText(/Season 1 \(1 ep\)/i);

    fireEvent.click(within(tree).getByRole("button", { name: "Expand Season 1" }));
    const epNode = await screen.findByText(/E01 · Pilot/i);
    fireEvent.click(epNode);

    const inspector = await screen.findByTestId("mm-inspector");
    await waitFor(() => {
      expect(within(inspector).getByText("Walter White begins.")).toBeInTheDocument();
    });
  });

  it("renders Movie Sets tree and adds a movie to a collection", async () => {
    signInContentEditor();

    const colId = "col-1";
    const movieId = "mov-1";

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes(`/api/v1/admin/collections/${colId}`) && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({ data: { id: colId, ...body } }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/admin/collections")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: colId,
                title: "The Matrix Collection",
                slug: "the-matrix-collection",
                kind: "collection",
                isActive: true,
                titleIds: [],
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/admin/titles")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: movieId,
                slug: "the-matrix",
                type: "movie",
                title: "The Matrix",
                maturityRating: "r",
                metadata: { year: 1999 },
              },
            ],
            pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    currentSearch = "tab=sets";
    render(
      <AdminProviders>
        <MediaManagerPage />
      </AdminProviders>,
    );

    const setsPanel = await screen.findByTestId("mm-sets-panel");
    fireEvent.click(within(setsPanel).getByText("The Matrix Collection"));
    const inspector = await within(setsPanel).findByTestId("mm-set-inspector");

    fireEvent.change(within(inspector).getByLabelText("Add movie to set"), {
      target: { value: movieId },
    });
    fireEvent.click(within(inspector).getByRole("button", { name: "+ Add Movie" }));
    fireEvent.click(within(inspector).getByRole("button", { name: "Save Movie Set" }));

    await waitFor(() => {
      expect(within(setsPanel).getByText(/Saved "The Matrix Collection"/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalled();
  });
});
