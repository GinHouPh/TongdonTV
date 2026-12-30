import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const navState = vi.hoisted(() => ({
  pathname: "/content/collections",
  search: "",
  replace: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => navState.pathname,
  useSearchParams: () => new URLSearchParams(navState.search),
  useRouter: () => ({ push: navState.push, replace: navState.replace }),
}));

import { AdminProviders } from "@/components/admin-providers";
import { AdminShell } from "@/components/admin-shell";
import CollectionsPage from "@/app/content/collections/page";
import GenresPage from "@/app/content/genres/page";
import TagsPage from "@/app/content/tags/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

beforeEach(() => {
  navState.pathname = "/content/collections";
  navState.search = "";
  navState.replace.mockReset();
  navState.push.mockReset();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

function signInEditor() {
  useAdminSessionStore.setState({
    accessToken: "editor-token",
    refreshToken: "rt",
    mfaVerified: true,
    roles: ["content_editor", "reviewer_publisher", "super_admin"],
    user: { id: "u-ed", email: "editor@tongdontv.local", status: "active" },
  });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function installFetchMock() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const raw =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(raw, "http://localhost");
    const pathname = url.pathname;

    if (pathname.endsWith("/api/v1/admin/collections")) {
      return json({
        data: [
          {
            id: "col-1",
            slug: "family-picks",
            title: "Family Picks",
            kind: "editorial",
            sortOrder: 1,
            isActive: true,
            titleIds: [],
          },
        ],
      });
    }
    if (pathname.endsWith("/api/v1/admin/genres")) {
      return json({ data: [{ id: "genre-1", name: "News", slug: "news", description: null }] });
    }
    if (pathname.endsWith("/api/v1/admin/tags")) {
      return json({ data: [{ id: "tag-1", name: "Action", slug: "action" }] });
    }
    if (pathname.endsWith("/api/v1/admin/titles")) {
      const type = url.searchParams.get("type") ?? "";
      if (type === "live_tv") {
        return json({
          data: [
            {
              id: "live-1",
              title: "Tongdon News",
              type: "live_tv",
              genres: ["News"],
              metadata: { collectionIds: ["col-1"], tagIds: ["tag-1"] },
            },
          ],
          pagination: { total: 1, page: 1, limit: 500, pages: 1 },
        });
      }
      return json({
        data: [],
        pagination: { total: 0, page: 1, limit: 500, pages: 0 },
      });
    }
    return json({ data: [] });
  });
}

function linkWithText(scope: HTMLElement, text: string): HTMLAnchorElement {
  const link = within(scope)
    .getAllByRole("link")
    .find((candidate) => candidate.textContent?.includes(text));
  if (!link) throw new Error(`No link containing "${text}"`);
  return link as HTMLAnchorElement;
}

describe("CR-043 Content Studio routing & taxonomy scoping", () => {
  it("Collections reflects ?from= reactively, scopes header/sibling links and updates the URL from chips", async () => {
    signInEditor();
    installFetchMock();
    navState.pathname = "/content/collections";
    navState.search = "from=live";

    const { rerender } = render(
      <AdminProviders>
        <CollectionsPage />
      </AdminProviders>,
    );

    await screen.findByText("Family Picks");
    await waitFor(() =>
      expect(screen.getByTestId("collections-page").textContent).toContain(
        "Showing collections for Live TV",
      ),
    );
    let page = screen.getByTestId("collections-page");
    expect(linkWithText(page, "Live TV")).toHaveAttribute("href", "/content/live");
    expect(linkWithText(page, "Genres")).toHaveAttribute("href", "/content/genres?from=live");
    expect(linkWithText(page, "Tags")).toHaveAttribute("href", "/content/tags?from=live");

    const chips = within(page).getByTestId("taxonomy-library-chips");
    expect(
      within(chips).getByRole("button", { name: "collections used in Live TV" }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(
      within(chips).getByRole("button", { name: "collections used in TV Shows" }),
    );
    expect(navState.replace).toHaveBeenCalledWith("/content/collections?from=tv", {
      scroll: false,
    });

    fireEvent.click(within(chips).getByRole("button", { name: "All libraries" }));
    expect(navState.replace).toHaveBeenCalledWith("/content/collections", {
      scroll: false,
    });

    // Query-only navigation (same pathname) must update the page scope.
    navState.search = "from=shorts";
    rerender(
      <AdminProviders>
        <CollectionsPage />
      </AdminProviders>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("collections-page").textContent).toContain(
        "Showing collections for Shorts",
      ),
    );
    page = screen.getByTestId("collections-page");
    expect(linkWithText(page, "Shorts")).toHaveAttribute("href", "/content/shorts");
    expect(linkWithText(page, "Genres")).toHaveAttribute("href", "/content/genres?from=shorts");
  });

  it("Genres treats legacy ?from=persons as unscoped shared taxonomy and follows URL scope", async () => {
    signInEditor();
    installFetchMock();
    navState.pathname = "/content/genres";
    navState.search = "from=persons";

    const { rerender } = render(
      <AdminProviders>
        <GenresPage />
      </AdminProviders>,
    );

    await screen.findByText("News");
    await waitFor(() =>
      expect(screen.getByTestId("genres-page").textContent).toContain(
        "Showing genres for All libraries",
      ),
    );
    let page = screen.getByTestId("genres-page");
    expect(linkWithText(page, "Content Studio")).toHaveAttribute("href", "/content");
    expect(linkWithText(page, "Collections")).toHaveAttribute("href", "/content/collections");
    expect(linkWithText(page, "Tags")).toHaveAttribute("href", "/content/tags");
    expect(
      within(within(page).getByTestId("taxonomy-library-chips")).getByRole("button", {
        name: "All libraries",
      }),
    ).toHaveAttribute("aria-pressed", "true");

    navState.search = "from=videos";
    rerender(
      <AdminProviders>
        <GenresPage />
      </AdminProviders>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("genres-page").textContent).toContain(
        "Showing genres for Videos",
      ),
    );
    page = screen.getByTestId("genres-page");
    expect(linkWithText(page, "Videos")).toHaveAttribute("href", "/content/videos");
    expect(linkWithText(page, "Collections")).toHaveAttribute(
      "href",
      "/content/collections?from=videos",
    );
  });

  it("Tags keeps Person scope (all tags, no Collections) and switches to library scope from the URL", async () => {
    signInEditor();
    installFetchMock();
    navState.pathname = "/content/tags";
    navState.search = "from=persons";

    const { rerender } = render(
      <AdminProviders>
        <TagsPage />
      </AdminProviders>,
    );

    await screen.findByText("#Action");
    await waitFor(() =>
      expect(screen.getByTestId("tags-page").textContent).toContain("Showing tags for Person"),
    );
    let page = screen.getByTestId("tags-page");
    expect(linkWithText(page, "Persons")).toHaveAttribute("href", "/content/persons");
    expect(linkWithText(page, "Categories")).toHaveAttribute("href", "/content/categories");
    expect(
      within(page)
        .getAllByRole("link")
        .some((link) => link.getAttribute("href")?.startsWith("/content/collections")),
    ).toBe(false);

    navState.search = "from=live";
    rerender(
      <AdminProviders>
        <TagsPage />
      </AdminProviders>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("tags-page").textContent).toContain(
        "Showing tags for Live TV",
      ),
    );
    page = screen.getByTestId("tags-page");
    expect(linkWithText(page, "Live TV")).toHaveAttribute("href", "/content/live");
    expect(linkWithText(page, "Collections")).toHaveAttribute("href", "/content/collections?from=live");
    expect(linkWithText(page, "Genres")).toHaveAttribute("href", "/content/genres?from=live");
    expect(
      within(within(page).getByTestId("taxonomy-library-chips")).getByRole("button", {
        name: "tags used in Live TV",
      }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(
      within(within(page).getByTestId("taxonomy-library-chips")).getByRole("button", {
        name: "All libraries",
      }),
    );
    expect(navState.replace).toHaveBeenCalledWith("/content/tags", { scroll: false });
  });

  it("AdminShell resolves level-2/level-3 from ?from=, ?library= and reacts to query-only navigation", async () => {
    signInEditor();
    navState.pathname = "/content/collections";
    navState.search = "from=live";
    window.history.replaceState(null, "", "/content/collections?from=live");

    render(
      <AdminProviders>
        <AdminShell title="Collections" requiredRoles={["content_editor", "super_admin"]}>
          <div>Body</div>
        </AdminShell>
      </AdminProviders>,
    );

    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    const sidebar = screen.getByRole("complementary", { name: "Level 2 module sidebar" });
    expect(within(breadcrumb).getByText("Content Studio")).toBeInTheDocument();
    expect(within(breadcrumb).getByText("Live TV")).toBeInTheDocument();
    expect(within(breadcrumb).getByText("Collections")).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: "Live TV" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    let subSidebar = screen.getByRole("complementary", { name: "Level 3 sub-sidebar" });
    expect(within(subSidebar).getByRole("link", { name: "Collections" })).toHaveAttribute(
      "href",
      "/content/collections?from=live",
    );
    expect(within(subSidebar).getByRole("link", { name: "Collections" })).toHaveAttribute(
      "data-active",
      "true",
    );

    // Same pathname, different ?from=: shell must switch library context.
    navState.search = "from=shorts";
    await act(async () => {
      window.history.replaceState(null, "", "/content/collections?from=shorts");
    });
    expect(within(breadcrumb).getByText("Shorts")).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: "Shorts" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    subSidebar = screen.getByRole("complementary", { name: "Level 3 sub-sidebar" });
    expect(within(subSidebar).getByRole("link", { name: "Collections" })).toHaveAttribute(
      "href",
      "/content/collections?from=shorts",
    );

    // Person Tag scope resolves to Person, not a media library.
    navState.pathname = "/content/tags";
    navState.search = "from=persons";
    await act(async () => {
      window.history.replaceState(null, "", "/content/tags?from=persons");
    });
    expect(within(breadcrumb).getByText("Person")).toBeInTheDocument();
    expect(within(breadcrumb).getByText("Tag")).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: "Person" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    // ?library= selects the library level-2 and the matching Create level-3.
    navState.pathname = "/content/new";
    navState.search = "library=tv";
    await act(async () => {
      window.history.replaceState(null, "", "/content/new?library=tv");
    });
    expect(within(breadcrumb).getByText("TV Shows")).toBeInTheDocument();
    expect(within(breadcrumb).getByText("Create Series, Seasons & Episodes")).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: "TV Shows" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    subSidebar = screen.getByRole("complementary", { name: "Level 3 sub-sidebar" });
    expect(
      within(subSidebar).getByRole("link", { name: "Create Series, Seasons & Episodes" }),
    ).toHaveAttribute("data-active", "true");
  });

  it("removes replaying entry animations from shell chrome (no navigation blink)", () => {
    const css = readFileSync(path.resolve(process.cwd(), "src/app/globals.css"), "utf8");
    const selectors = [
      ".admin-logo-text",
      ".admin-sidebar-module-meta",
      ".admin-sidebar-link-label",
      ".admin-subsidebar",
      ".admin-main > *",
    ];
    for (const selector of selectors) {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const body = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
      expect(body, `${selector} should not replay an entry animation`).not.toMatch(
        /\banimation\s*:/,
      );
    }
    // Keyframes stay defined for other valid uses and reduced-motion coverage.
    expect(css).toContain("@keyframes adminSubSidebarIn");
    expect(css).toContain("@keyframes adminDockLabelIn");
  });
});
