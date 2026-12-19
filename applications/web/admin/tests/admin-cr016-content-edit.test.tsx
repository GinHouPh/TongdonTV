import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

const EDIT_TITLE_ID = "11111111-1111-4111-8111-111111111111";

let mockSectionParam = "";

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: EDIT_TITLE_ID }),
  usePathname: () => `/content/${EDIT_TITLE_ID}`,
  useSearchParams: () => new URLSearchParams(mockSectionParam ? { section: mockSectionParam } : {}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import ContentStudioPage from "@/app/content/page";
import ContentEditPage from "@/app/content/[id]/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  mockSectionParam = "";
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

describe("CR-016 StreamIt Content Library Toolbar, DataTable & Dedicated /content/[id] Edit Page", () => {
  it("renders StreamIt-style opposed toolbar, hides advanced filters inside slide-over drawer until opened, renders clean DataTable with Edit links & hints, and passes axe-core", async () => {
    signInContentEditor();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            {
              id: EDIT_TITLE_ID,
              slug: "midnight-signal",
              type: "series",
              title: "Midnight Signal",
              synopsis: "Noir sci-fi anthology",
              maturityRating: "tv14",
              genres: ["Sci-Fi", "Thriller"],
              editorialStatus: "draft",
              version: 1,
            },
            {
              id: "22222222-2222-4222-8222-222222222222",
              slug: "solar-drift",
              type: "movie",
              title: "Solar Drift",
              synopsis: "Deep orbit mission",
              maturityRating: "pg13",
              genres: ["Action"],
              editorialStatus: "published",
              version: 3,
            },
          ],
          pagination: { total: 2, page: 1, limit: 50, pages: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const { container } = render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    const toolbar = screen.getByTestId("content-toolbar");
    expect(within(toolbar).getByLabelText("Editorial Status")).toBeInTheDocument();
    expect(within(toolbar).getByLabelText("Search titles")).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: /Advanced Filter/i })).toBeInTheDocument();
    // Secondary dropdowns are tucked inside the slide-over drawer instead of crowding the main bar
    expect(screen.queryByRole("dialog", { name: "Advanced Content Filters" })).not.toBeInTheDocument();

    const table = await screen.findByTestId("content-catalog-table");
    expect(table.tagName).toBe("TABLE");
    expect(within(table).getByRole("columnheader", { name: "Media" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Status" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Action" })).toBeInTheDocument();

    const editLink = within(table).getByRole("link", { name: "Edit Midnight Signal" });
    expect(editLink).toHaveAttribute("href", `/content/${EDIT_TITLE_ID}`);
    expect(editLink).toHaveAttribute("data-hint", "Edit media details");

    // Status quick filter works cleanly from top bar
    fireEvent.change(within(toolbar).getByLabelText("Editorial Status"), {
      target: { value: "published" },
    });
    expect(within(table).queryByText("Midnight Signal")).not.toBeInTheDocument();
    expect(within(table).getByText("Solar Drift")).toBeInTheDocument();

    // Open slide-over Advanced Filter drawer & filter by Type + Clear Filters
    fireEvent.click(within(toolbar).getByRole("button", { name: /Advanced Filter/i }));
    const drawer = await screen.findByRole("dialog", { name: "Advanced Content Filters" });
    expect(within(drawer).getByLabelText("Filter by type")).toBeInTheDocument();
    expect(within(drawer).getByLabelText("Filter by maturity")).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole("button", { name: "Clear filters" }));

    expect(await within(table).findByText("Midnight Signal")).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders dedicated /content/[id] 4-tab editor with << Back link, metadata edit, assets upload, territory save, WF-001 transitions & 0 axe violations", async () => {
    signInContentEditor();

    const fetchSpy = vi
      .fn<typeof fetch>()
      // 1. Load title by id (deep-scan fix: single-title endpoint, no list scan)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: EDIT_TITLE_ID,
              slug: "midnight-signal",
              type: "series",
              title: "Midnight Signal",
              synopsis: "Noir sci-fi anthology",
              maturityRating: "tv14",
              genres: ["Sci-Fi", "Thriller"],
              castCrew: [{ name: "Aria Lin", role: "Creator" }],
              relatedTitleIds: [],
              editorialStatus: "draft",
              version: 1,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      // 2. Load title assets
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "asset-1",
                titleId: EDIT_TITLE_ID,
                kind: "video_source",
                storageKey: "uploads/midnight/master.mp4",
                processingStatus: "ready",
                durationSeconds: 1500,
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      // 3. PATCH metadata update
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: EDIT_TITLE_ID,
              slug: "midnight-signal",
              type: "series",
              title: "Midnight Signal Director Cut",
              synopsis: "Extended cut",
              maturityRating: "tv14",
              genres: ["Sci-Fi", "Thriller"],
              castCrew: [{ name: "Aria Lin", role: "Creator" }],
              relatedTitleIds: [],
              editorialStatus: "draft",
              version: 2,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      // 4. POST asset upload URL
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            assetId: "asset-poster-1",
            uploadUrl: "http://localhost:9000/signed",
            storageKey: "uploads/midnight/poster.jpg",
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      )
      // 5. POST territory right
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "tr-us-1",
              titleId: EDIT_TITLE_ID,
              countryCode: "US",
              accessType: "svod",
              validFrom: "2026-12-13T00:00:00Z",
              validUntil: null,
              isAllowed: true,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      // 6. POST WF-001 transition -> review
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: EDIT_TITLE_ID,
              editorialStatus: "review",
              version: 2,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const { container } = render(
      <AdminProviders>
        <ContentEditPage />
      </AdminProviders>,
    );

    // CR-032: back link returns to the title's media library (series → TV Shows).
    const backLink = await screen.findByRole("link", { name: /Back to TV Shows/i });
    expect(backLink).toHaveAttribute("href", "/content/tv");
    expect(await screen.findByLabelText("Edit title name")).toHaveValue("Midnight Signal");

    // Tab 1: Metadata & Cast save
    fireEvent.change(screen.getByLabelText("Edit title name"), {
      target: { value: "Midnight Signal Director Cut" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Title Changes" }));
    expect(await screen.findByText(/Updated title Midnight Signal Director Cut \(v2\)/i)).toBeInTheDocument();

    // Tab 2: Media Assets & Quality
    fireEvent.click(screen.getByRole("tab", { name: /Media Assets/i }));
    expect(await screen.findByText(/uploads\/midnight\/master\.mp4/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Upload asset kind"), { target: { value: "poster" } });
    fireEvent.click(screen.getByRole("button", { name: /Queue Upload/i }));
    expect(await screen.findByText(/uploads\/midnight\/poster\.jpg/)).toBeInTheDocument();

    // Tab 3: Territory Rights
    fireEvent.click(screen.getByRole("tab", { name: /Territory Rights/i }));
    fireEvent.change(screen.getByLabelText("Territory country code"), { target: { value: "US" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Territory Right" }));
    expect(await screen.findByText(/Territory US \(svod\) saved/i)).toBeInTheDocument();

    // Tab 4: Publishing & WF-001
    fireEvent.click(screen.getByRole("tab", { name: /Publishing/i }));
    fireEvent.click(screen.getByRole("button", { name: "Submit Review" }));
    await waitFor(() => {
      expect(screen.getByText(/moved to review/i)).toBeInTheDocument();
    });

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("deep-scan fix: ?section=publishing deep-link opens the Publishing tab and Arrow keys move between tabs", async () => {
    mockSectionParam = "publishing";
    signInContentEditor();

    const fetchSpy = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: EDIT_TITLE_ID,
              slug: "midnight-signal",
              type: "series",
              title: "Midnight Signal",
              synopsis: "Noir sci-fi anthology",
              maturityRating: "tv14",
              genres: ["Sci-Fi", "Thriller"],
              castCrew: [{ name: "Aria Lin", role: "Creator" }],
              relatedTitleIds: [],
              editorialStatus: "draft",
              version: 1,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchSpy);

    render(
      <AdminProviders>
        <ContentEditPage />
      </AdminProviders>,
    );

    // Deep-linked tab is the selected one on first render.
    const publishingTab = await screen.findByRole("tab", { name: /Publishing/i });
    expect(publishingTab).toHaveAttribute("aria-selected", "true");
    expect(document.getElementById("panel-publishing")).toBeInTheDocument();

    // ArrowRight from Publishing wraps to Metadata and moves focus.
    const tablist = screen.getByRole("tablist", { name: /Edit media sections/i });
    fireEvent.keyDown(tablist, { key: "ArrowRight" });
    const metadataTab = screen.getByRole("tab", { name: /Metadata & Cast/i });
    expect(metadataTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(metadataTab);

    // ArrowLeft wraps back to Publishing.
    fireEvent.keyDown(tablist, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: /Publishing/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
