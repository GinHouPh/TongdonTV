import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Mutable navigation mocks: the legacy-creates redirect and the new page's
// ?library= param are driven by these.
let currentPathname = "/content";
let currentSearch = "";
const routerReplace = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => currentPathname,
  useSearchParams: () => new URLSearchParams(currentSearch),
  useRouter: () => ({ push: vi.fn(), replace: routerReplace }),
}));

import { AdminProviders } from "@/components/admin-providers";
import AdminShellProbe from "@/app/content/new/page";
import ContentStudioPage from "@/app/content/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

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

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
  routerReplace.mockReset();
  currentPathname = "/content";
  currentSearch = "";
});

describe("Content Studio: standalone New Title page", () => {
  it("renders the create form for the ?library= scoped library and creates a draft", async () => {
    signInEditor();
    currentPathname = "/content/new";
    currentSearch = "library=tv";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      json(
        {
          data: {
            id: "44444444-4444-4444-8444-444444444444",
            slug: "galaxy-ep-1",
            type: "episode",
            title: "Galaxy Pilot",
            maturityRating: "pg13",
            editorialStatus: "draft",
            version: 1,
          },
        },
        201,
      ),
    );

    render(
      <AdminProviders>
        <AdminShellProbe />
      </AdminProviders>,
    );

    const page = await screen.findByTestId("new-title-page");
    expect(within(page).getByText(/Create TV Shows Draft/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("New title type"), { target: { value: "episode" } });
    fireEvent.change(screen.getByLabelText("Title name"), { target: { value: "Galaxy Pilot" } });
    fireEvent.change(screen.getByLabelText("URL slug"), { target: { value: "galaxy-ep-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Draft Title" }));

    expect(await screen.findByText(/Created draft title Galaxy Pilot/i)).toBeInTheDocument();

    const body = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.body));
    expect(body).toMatchObject({ type: "episode", title: "Galaxy Pilot", slug: "galaxy-ep-1" });
  });

  it("redirects legacy ?section=create deep-links to /content/new for the library", async () => {
    signInEditor();
    currentPathname = "/content/tv";
    currentSearch = "section=create";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValue(
      json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } }),
    );

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    await waitFor(() =>
      expect(routerReplace).toHaveBeenCalledWith("/content/new?library=tv"),
    );
  });

  it("import success offers View drafts and refreshes the library table", async () => {
    signInEditor();
    currentPathname = "/content";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    // 1) initial titles list
    fetchSpy.mockResolvedValueOnce(
      json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } }),
    );
    // 2) provider search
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
    // 3) import create
    fetchSpy.mockResolvedValueOnce(
      json(
        {
          data: {
            id: "33333333-3333-4333-8333-333333333333",
            slug: "the-matrix",
            type: "movie",
            title: "The Matrix",
            maturityRating: "r",
            editorialStatus: "draft",
            version: 1,
          },
        },
        201,
      ),
    );
    // 4) library refresh after import
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            id: "33333333-3333-4333-8333-333333333333",
            slug: "the-matrix",
            type: "movie",
            title: "The Matrix",
            maturityRating: "r",
            editorialStatus: "draft",
            version: 1,
          },
        ],
        pagination: { total: 1, page: 1, limit: 50, pages: 1 },
      }),
    );

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    const wizard = await screen.findByTestId("tmdb-import-wizard");
    fireEvent.change(within(wizard).getByLabelText(/Search TMDb by title/i), {
      target: { value: "The Matrix" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Search TMDb/i }));

    const table = await within(wizard).findByTestId("metadata-import-results-table");
    fireEvent.click(within(table).getByRole("button", { name: /^Import$/i }));
    const dialog = await screen.findByTestId("import-confirm-dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Confirm Import The Matrix/i }));

    // Success copy points at the drafts; the table refresh re-lists titles.
    expect(await screen.findByText(/Created draft title The Matrix/i)).toBeInTheDocument();
    const links = await screen.findByTestId("created-draft-links");
    expect(within(links).getByRole("button", { name: /View drafts/i })).toBeInTheDocument();
    await waitFor(() => expect(fetchSpy.mock.calls.length).toBeGreaterThanOrEqual(4));
  });
});
