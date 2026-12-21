import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => "/content/tv",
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

function signInEditor() {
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

function seriesItem(overrides: Record<string, unknown> = {}) {
  return {
    id: SERIES_ID,
    slug: "midnight-signal",
    type: "series",
    title: "Midnight Signal",
    maturityRating: "tv14",
    genres: ["Sci-Fi"],
    editorialStatus: "draft",
    version: 1,
    ...overrides,
  };
}

function episodeItem(overrides: Record<string, unknown> = {}) {
  return {
    id: EPISODE_ID,
    slug: "midnight-signal-s01e01",
    type: "episode",
    title: "Midnight Signal S01E01",
    maturityRating: "tv14",
    genres: ["Sci-Fi"],
    editorialStatus: "review",
    version: 3,
    ...overrides,
  };
}

describe("Admin Content Studio bulk actions, territory dialog & artwork thumbnails", () => {
  it("renders poster artwork in the list and falls back to initials when artwork is missing", async () => {
    signInEditor();
    const posterUrl = "https://image.tmdb.org/t/p/w342/midnight-signal.jpg";
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      json({
        data: [
          seriesItem({ metadata: { posterUrl, backdropUrl: null } }),
          episodeItem({ metadata: { posterUrl: null, backdropUrl: null } }),
        ],
        pagination: { total: 2, page: 1, limit: 50, pages: 1 },
      }),
    );

    const { container } = render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    const table = await screen.findByTestId("content-catalog-table");
    const img = table.querySelector(`img[src="${posterUrl}"]`);
    expect(img).not.toBeNull();
    expect(img?.closest(".admin-media-thumb--image")).not.toBeNull();

    // Episode has no artwork: only one <img> in the table, and its initials render.
    expect(table.querySelectorAll("img")).toHaveLength(1);
    expect(container.querySelector(".admin-media-thumb span")?.textContent).toMatch(/MS/);
  });

  it("runs bulk approve / publish / send-to-draft through the bulk-transition endpoint and surfaces blockers", async () => {
    signInEditor();
    const listResponse = () =>
      json({
        data: [seriesItem(), episodeItem()],
        pagination: { total: 2, page: 1, limit: 50, pages: 1 },
      });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.includes("/api/v1/admin/titles/bulk-transition")) {
        return json({
          data: [
            { id: SERIES_ID, status: "updated" },
            {
              id: EPISODE_ID,
              status: "error",
              error: "Publish blockers remain unresolved",
              blockers: ["MISSING_TERRITORY_RIGHT"],
            },
          ],
        });
      }
      if (method === "GET" && url.includes("/api/v1/admin/titles")) return listResponse();
      return json({ error: { code: "ERR_NOT_FOUND", message: "not mocked" } }, 404);
    });

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    await screen.findByTestId("content-catalog-table");

    const transitions: Array<{ ids: string[]; targetStatus: string }> = [];
    const seq: Array<{ button: RegExp; targetStatus: string; message: RegExp }> = [
      { button: /Bulk approve \(2\)/, targetStatus: "approved", message: /Approved: 1 updated, 1 blocked/i },
      { button: /Bulk publish \(2\)/, targetStatus: "published", message: /Published: 1 updated, 1 blocked/i },
      { button: /Send to draft \(2\)/, targetStatus: "draft", message: /Sent to draft: 1 updated, 1 blocked/i },
    ];

    for (const step of seq) {
      fireEvent.click(screen.getByLabelText(/Select all visible titles/i));
      fireEvent.click(await screen.findByRole("button", { name: step.button }));
      expect(await screen.findByText(step.message)).toBeInTheDocument();
      // Blocked title note includes the blocker code from the per-id result.
      expect(
        screen.getByText(/Midnight Signal S01E01: Publish blockers remain unresolved.*MISSING_TERRITORY_RIGHT/i),
      ).toBeInTheDocument();

      const bulkCalls = fetchSpy.mock.calls.filter((call) =>
        String(call[0]).includes("/api/v1/admin/titles/bulk-transition"),
      );
      const last = bulkCalls[bulkCalls.length - 1];
      expect(last).toBeTruthy();
      transitions.push(JSON.parse(String((last?.[1] as RequestInit)?.body)));
    }

    expect(transitions).toEqual([
      { ids: [SERIES_ID, EPISODE_ID], targetStatus: "approved" },
      { ids: [SERIES_ID, EPISODE_ID], targetStatus: "published" },
      { ids: [SERIES_ID, EPISODE_ID], targetStatus: "draft" },
    ]);
  });

  it("bulk territory dialog normalizes countries, narrows selection by media type, and posts to bulk-territories", async () => {
    signInEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();

      if (url.includes("/api/v1/admin/titles/bulk-territories")) {
        return json({
          data: [{ id: EPISODE_ID, status: "updated", countriesUpdated: 2 }],
        });
      }
      if (method === "GET" && url.includes("/api/v1/admin/titles")) {
        const parsed = new URL(url, "http://localhost");
        const page = Number(parsed.searchParams.get("page") ?? "1");
        return json({
          data: page === 1 ? [seriesItem()] : [episodeItem()],
          pagination: { total: 2, page, limit: 50, pages: 2 },
        });
      }
      return json({ error: { code: "ERR_NOT_FOUND", message: "not mocked" } }, 404);
    });

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    await screen.findByTestId("content-catalog-table");
    // First page shows only the series.
    expect(screen.getByText("Midnight Signal")).toBeInTheDocument();

    // Select All Matching paginates every page so the episode is included too.
    fireEvent.click(screen.getByRole("button", { name: /Select All Matching/i }));
    expect(
      await screen.findByText(/Selected all 2 title\(s\) matching current filters/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Territorial rights \(2\)/i }));
    const dialog = await screen.findByTestId("bulk-territory-dialog");

    fireEvent.change(screen.getByLabelText(/Territories \(2-letter codes/i), {
      target: { value: "us, gb, us" },
    });
    fireEvent.change(screen.getByLabelText("Media type"), { target: { value: "episode" } });
    fireEvent.change(screen.getByLabelText("Access type"), { target: { value: "tvod" } });
    fireEvent.click(screen.getByLabelText(/Allowed in these territories/i));

    fireEvent.click(screen.getByRole("button", { name: /Apply Territory Rights/i }));

    expect(
      await screen.findByText(/Territory rights \(US, GB · tvod · blocked\): 1 title\(s\) updated, 0 failed/i),
    ).toBeInTheDocument();
    await waitFor(() => expect(dialog).not.toBeInTheDocument());

    const call = fetchSpy.mock.calls.find((c) =>
      String(c[0]).includes("/api/v1/admin/titles/bulk-territories"),
    );
    expect(call).toBeTruthy();
    expect(JSON.parse(String((call?.[1] as RequestInit)?.body))).toEqual({
      ids: [EPISODE_ID],
      countryCodes: ["US", "GB"],
      accessType: "tvod",
      isAllowed: false,
    });
  });

  it("rejects invalid territory codes before calling the API", async () => {
    signInEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (method === "GET" && url.includes("/api/v1/admin/titles")) {
        return json({
          data: [seriesItem()],
          pagination: { total: 1, page: 1, limit: 50, pages: 1 },
        });
      }
      return json({ error: { code: "ERR_NOT_FOUND", message: "not mocked" } }, 404);
    });

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    await screen.findByTestId("content-catalog-table");
    fireEvent.click(screen.getByLabelText(/Select all visible titles/i));
    fireEvent.click(await screen.findByRole("button", { name: /Territorial rights \(1\)/i }));

    fireEvent.change(screen.getByLabelText(/Territories \(2-letter codes/i), {
      target: { value: "USA, GB" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Apply Territory Rights/i }));

    expect(
      await screen.findByText(/Invalid territory code\(s\): USA\. Use 2-letter ISO codes/i),
    ).toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.some((c) => String(c[0]).includes("/bulk-territories")),
    ).toBe(false);
  });
});
