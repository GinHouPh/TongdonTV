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

describe("CR-061: Media Manager Phase 3 — OTT Modules", () => {
  it("loads Live TV & EPG, adds a programme, and saves EPG schedule", async () => {
    signInContentEditor();
    const chId = "ch-1";

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/v1/admin/live-tv/schedule")) {
        if (init?.method === "PUT") {
          return new Response(
            JSON.stringify({ data: { channelId: chId, programmes: [{ id: "p1", title: "New Programme", description: "", episode: null, start: "2027-01-01T00:00:00Z", end: "2027-01-01T01:00:00Z", isMovie: false }] } }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({ data: { channelId: chId, slug: "news-24", name: "News 24", channelNumber: "101", streamUrl: "https://cdn/news.m3u8", category: "News", genres: [], artworkUrl: null, programmes: [] } }),
          { status: 200 },
        );
      }
      if (url.includes(`/api/v1/admin/titles/${chId}`)) {
        return new Response(
          JSON.stringify({
            data: { id: chId, slug: "news-24", type: "live_tv", title: "News 24", channelNumber: "101", streamUrl: "https://cdn/news.m3u8", maturityRating: "pg" },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/admin/titles")) {
        return new Response(
          JSON.stringify({
            data: [{ id: chId, slug: "news-24", type: "live_tv", title: "News 24", channelNumber: "101", streamUrl: "https://cdn/news.m3u8", maturityRating: "pg" }],
            pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    currentSearch = "tab=live";
    render(
      <AdminProviders>
        <MediaManagerPage />
      </AdminProviders>,
    );

    const livePanel = await screen.findByTestId("mm-live-panel");
    const liveTable = within(livePanel).getByTestId("mm-live-table");
    expect(within(liveTable).getByText("News 24")).toBeInTheDocument();

    fireEvent.click(within(liveTable).getByText("News 24"));
    fireEvent.click(within(livePanel).getByRole("button", { name: "+ Add Programme" }));
    fireEvent.click(within(livePanel).getByRole("button", { name: "Save EPG Schedule" }));

    await waitFor(() => {
      expect(within(livePanel).getByText("EPG schedule saved.")).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalled();
  });

  it("loads Persons directory and saves biography edits, and runs Publishing bulk transition", async () => {
    signInContentEditor();

    const personId = "per-1";
    const titleId = "tit-1";

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes(`/api/v1/admin/persons/${personId}`) && init?.method === "PATCH") {
        return new Response(
          JSON.stringify({ data: { id: personId, name: "Christopher Nolan", slug: "christopher-nolan", status: "published", biography: "Director." } }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/admin/persons")) {
        return new Response(
          JSON.stringify({
            data: [{ id: personId, name: "Christopher Nolan", slug: "christopher-nolan", status: "draft", biography: "" }],
            pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/admin/titles/bulk-transition")) {
        return new Response(
          JSON.stringify({ data: [{ id: titleId, status: "updated" }] }),
          { status: 200 },
        );
      }
      if (url.includes("/api/v1/admin/titles")) {
        return new Response(
          JSON.stringify({
            data: [{ id: titleId, slug: "dune", type: "movie", title: "Dune", maturityRating: "pg13" }],
            pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    currentSearch = "tab=persons";
    const view = render(
      <AdminProviders>
        <MediaManagerPage />
      </AdminProviders>,
    );

    // Persons tab
    const personsPanel = await screen.findByTestId("mm-persons-panel");
    const personsTable = await within(personsPanel).findByTestId("mm-persons-table");
    fireEvent.click(within(personsTable).getByText("Christopher Nolan"));
    const inspector = await within(personsPanel).findByTestId("mm-person-inspector");
    await within(inspector).findByDisplayValue("Christopher Nolan");
    fireEvent.click(within(inspector).getByRole("button", { name: "Save Person" }));
    await waitFor(
      () => {
        expect(
          within(personsPanel).getByText(/Saved "Christopher Nolan"/i),
        ).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    // Publishing tab
    currentSearch = "tab=publishing";
    view.rerender(
      <AdminProviders>
        <MediaManagerPage />
      </AdminProviders>,
    );
    const pubPanel = await screen.findByTestId("mm-publishing-panel");
    const pubTable = await within(pubPanel).findByTestId("mm-publishing-table");
    fireEvent.click(within(pubTable).getByLabelText("Select Dune"));
    fireEvent.click(within(pubPanel).getByRole("button", { name: "Submit for Review" }));
    await waitFor(() => {
      expect(within(pubPanel).getByText(/Transitioned 1 item\(s\) to review/i)).toBeInTheDocument();
    });
  });
});
