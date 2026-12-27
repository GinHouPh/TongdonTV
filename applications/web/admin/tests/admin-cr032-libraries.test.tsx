import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

let currentPathname = "/content/tv";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => currentPathname,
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
  currentPathname = "/content/tv";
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

const SERIES_ID = "11111111-1111-4111-8111-111111111111";
const EPISODE_ID = "22222222-2222-4222-8222-222222222222";

function tvLibraryResponse() {
  return json({
    data: [
      {
        id: SERIES_ID,
        slug: "midnight-signal",
        type: "series",
        title: "Midnight Signal",
        maturityRating: "tv14",
        genres: ["Sci-Fi"],
        editorialStatus: "draft",
        version: 1,
      },
      {
        id: EPISODE_ID,
        slug: "midnight-signal-s01e01",
        type: "episode",
        title: "Midnight Signal S01E01",
        maturityRating: "tv14",
        genres: ["Sci-Fi"],
        editorialStatus: "published",
        version: 3,
      },
    ],
    pagination: { total: 2, page: 1, limit: 50, pages: 1 },
  });
}

describe("CR-032 per-media Content Libraries (TASK-096)", () => {
  it("TV library requests server-side type filter, has Delete (no Archive), bulk-deletes with confirm, and passes axe", async () => {
    signInContentEditor();
    currentPathname = "/content/tv";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(tvLibraryResponse());
    // bulk-delete
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          { id: SERIES_ID, status: "deleted" },
          { id: EPISODE_ID, status: "error", error: "Unpublish the title before deleting it" },
        ],
      }),
    );
    // refresh after bulk delete
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            id: EPISODE_ID,
            slug: "midnight-signal-s01e01",
            type: "episode",
            title: "Midnight Signal S01E01",
            maturityRating: "tv14",
            genres: ["Sci-Fi"],
            editorialStatus: "published",
            version: 3,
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

    const table = await screen.findByTestId("content-catalog-table");
    expect(within(table).getAllByText(/Midnight Signal/).length).toBeGreaterThan(0);

    // Server-side per-media filter: /content/tv now shows only main TV shows (type=series).
    const firstUrl = String(fetchSpy.mock.calls[0]?.[0]);
    expect(firstUrl).toContain("type=series");
    expect(firstUrl).not.toContain("season");

    // Row actions: Delete present, Archive gone, CR-031 import card removed.
    expect(screen.getByRole("button", { name: `Delete Midnight Signal` })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Archive/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId("metadata-import-card")).not.toBeInTheDocument();

    // Select all visible, then bulk delete behind a confirm step.
    fireEvent.click(screen.getByLabelText(/Select all visible titles/i));
    const bulkBtn = await screen.findByRole("button", { name: /Delete Selected/i });
    fireEvent.click(bulkBtn);

    const confirm = await screen.findByRole("button", { name: /Confirm Delete Selected/i });
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(screen.getByText(/Bulk delete complete: 1 deleted, 1 blocked/i)).toBeInTheDocument(),
    );
    const bulkCall = fetchSpy.mock.calls[1];
    expect(String(bulkCall?.[0])).toContain("/api/v1/admin/titles/bulk-delete");
    expect(JSON.parse(String((bulkCall?.[1] as RequestInit)?.body))).toEqual({
      ids: [SERIES_ID, EPISODE_ID],
    });

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it("single Delete uses confirm then DELETE endpoint and removes Archive affordances", async () => {
    signInContentEditor();
    currentPathname = "/content/live";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            id: "33333333-3333-4333-8333-333333333333",
            slug: "news-24",
            type: "live_tv",
            title: "News 24",
            maturityRating: "pg",
            genres: [],
            editorialStatus: "draft",
            version: 1,
          },
        ],
        pagination: { total: 1, page: 1, limit: 50, pages: 1 },
      }),
    );
    fetchSpy.mockResolvedValueOnce(new Response(null, { status: 204 }));
    fetchSpy.mockResolvedValueOnce(
      json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } }),
    );

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    expect(await screen.findByText(/News 24/)).toBeInTheDocument();
    const firstUrl = String(fetchSpy.mock.calls[0]?.[0]);
    expect(firstUrl).toContain("type=live_tv");

    fireEvent.click(screen.getByRole("button", { name: "Delete News 24" }));
    const confirm = await screen.findByRole("button", { name: /Confirm Delete News 24/i });
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(screen.getByText(/Deleted News 24/i)).toBeInTheDocument(),
    );
    const delCall = fetchSpy.mock.calls[1];
    expect(String(delCall?.[0])).toContain("/api/v1/admin/titles/33333333-3333-4333-8333-333333333333");
    expect(((delCall?.[1] as RequestInit)?.method ?? "").toUpperCase()).toBe("DELETE");
  });

  it("published titles offer Unpublish & Delete (transition to draft, then DELETE)", async () => {
    signInContentEditor();
    currentPathname = "/content/live";
    const publishedId = "44444444-4444-4444-8444-444444444444";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            id: publishedId,
            slug: "news-24",
            type: "live_tv",
            title: "News 24",
            maturityRating: "pg",
            genres: [],
            editorialStatus: "published",
            version: 3,
          },
        ],
        pagination: { total: 1, page: 1, limit: 50, pages: 1 },
      }),
    );
    // 1. Transition published -> draft (unpublish)
    fetchSpy.mockResolvedValueOnce(
      json({ data: { id: publishedId, editorialStatus: "draft", version: 4 } }),
    );
    // 2. DELETE the now-draft title
    fetchSpy.mockResolvedValueOnce(new Response(null, { status: 204 }));
    // 3. Refresh list
    fetchSpy.mockResolvedValueOnce(
      json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } }),
    );

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    expect(await screen.findByText(/News 24/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete News 24" }));

    const unpublishDelete = await screen.findByRole("button", {
      name: /Unpublish & Delete News 24/i,
    });
    fireEvent.click(unpublishDelete);

    await waitFor(() =>
      expect(screen.getByText(/Unpublished and deleted News 24/i)).toBeInTheDocument(),
    );
    const transitionCall = fetchSpy.mock.calls[1];
    expect(String(transitionCall?.[0])).toContain(
      `/api/v1/admin/titles/${publishedId}/transition`,
    );
    expect(JSON.parse(String((transitionCall?.[1] as RequestInit)?.body))).toEqual({
      targetStatus: "draft",
    });
    const delCall = fetchSpy.mock.calls[2];
    expect(String(delCall?.[0])).toContain(`/api/v1/admin/titles/${publishedId}`);
    expect(((delCall?.[1] as RequestInit)?.method ?? "").toUpperCase()).toBe("DELETE");
  });

  it("Seasons page (/content/tv/seasons) supports searchable TV Show parent filter", async () => {
    signInContentEditor();
    currentPathname = "/content/tv/seasons";
    const series1Id = "55555555-5555-4555-8555-555555555555";
    const series2Id = "66666666-6666-4666-8666-666666666666";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("type=series")) {
        return json({
          data: [
            { id: series1Id, slug: "nova", type: "series", title: "Nova", maturityRating: "pg13", genres: [], version: 1 },
            { id: series2Id, slug: "dark-star", type: "series", title: "Dark Star", maturityRating: "tv14", genres: [], version: 1 },
          ],
          pagination: { total: 2, page: 1, limit: 100, pages: 1 },
        });
      }
      if (url.includes(`parentTitleId=${series1Id}`)) {
        return json({
          data: [
            {
              id: "77777777-7777-4777-8777-777777777777",
              slug: "nova-s1",
              type: "season",
              parentTitleId: series1Id,
              seasonNumber: 1,
              title: "Nova — Season 1",
              maturityRating: "pg13",
              genres: [],
              editorialStatus: "draft",
              version: 1,
            },
          ],
          pagination: { total: 1, page: 1, limit: 50, pages: 1 },
        });
      }
      return json({
        data: [],
        pagination: { total: 0, page: 1, limit: 50, pages: 0 },
      });
    });

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    const searchBox = await screen.findByLabelText("Search TV shows");
    fireEvent.change(searchBox, { target: { value: "Nova" } });

    const seriesSelect = screen.getByLabelText("Filter by TV Show") as HTMLSelectElement;
    // Only "All TV Shows" + "Nova" should remain after searching "Nova".
    expect(Array.from(seriesSelect.options).map((o) => o.text)).toEqual(["All TV Shows", "Nova"]);

    fireEvent.change(seriesSelect, { target: { value: series1Id } });
    expect(await screen.findByText(/Nova — Season 1/)).toBeInTheDocument();
  });
});
