import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProviders } from "@/components/admin-providers";
import ExperiencePagesDirectoryPage from "@/app/experience/page";
import ExperienceStudioPage from "@/app/experience/studio/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/experience",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function resolveFetchUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function jsonOk(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function signInEditor() {
  useAdminSessionStore.setState({
    accessToken: "editor-token",
    refreshToken: "rt",
    mfaVerified: true,
    roles: ["content_editor", "super_admin"],
    user: { id: "u-ed", email: "editor@tongdontv.local", status: "active" },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  useAdminSessionStore.getState().clearSession();
});

describe("TASK-070 CR-019 Experience Pages Directory, Creation Modal & Studio Route", () => {
  it("lists pages with search/filter/sort/Grid-List view, creates a new page via modal, deletes pages, and has 0 axe violations", async () => {
    signInEditor();

    let pagesDb: Array<{
      pageSlug: string;
      pageName: string;
      description: string;
      thumbnailUrl?: string;
      platform: string;
      status: string;
      version: number;
      sectionCount: number;
      publishedAt: string | null;
      updatedAt: string;
    }> = [
      {
        pageSlug: "home",
        pageName: "Mix",
        description: "Primary OTT home",
        thumbnailUrl: "https://cdn.example/mix.jpg",
        platform: "all",
        status: "published",
        version: 2,
        sectionCount: 4,
        publishedAt: "2026-12-15T06:00:00Z",
        updatedAt: "2026-12-15T06:00:00Z",
      },
      {
        pageSlug: "movies",
        pageName: "Movies",
        description: "Catalog films",
        platform: "web",
        status: "draft",
        version: 1,
        sectionCount: 2,
        publishedAt: null,
        updatedAt: "2026-12-15T05:00:00Z",
      },
    ];

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = resolveFetchUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/admin/experience/pages/movies") && method === "DELETE") {
        pagesDb = pagesDb.filter((p) => p.pageSlug !== "movies");
        return new Response(null, { status: 204 });
      }
      if (url.includes("/api/v1/admin/experience/pages") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          pageName: string;
          pageSlug: string;
          description?: string;
          thumbnailUrl?: string;
          platform: string;
        };
        pagesDb = [
          ...pagesDb,
          {
            pageSlug: body.pageSlug,
            pageName: body.pageName,
            description: body.description ?? "",
            thumbnailUrl: body.thumbnailUrl ?? "",
            platform: body.platform,
            status: "draft",
            version: 1,
            sectionCount: 1,
            publishedAt: null,
            updatedAt: "2026-12-15T09:00:00Z",
          },
        ];
        return jsonOk(
          {
            id: "exp-new-1",
            pageSlug: body.pageSlug,
            platform: body.platform,
            status: "draft",
            version: 1,
            pageMeta: { pageName: body.pageName, description: body.description, thumbnailUrl: body.thumbnailUrl },
            hero: null,
            sections: [],
            rails: [],
          },
          201,
        );
      }
      if (url.includes("/api/v1/admin/experience/pages")) {
        return jsonOk({ data: pagesDb });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperiencePagesDirectoryPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("Mix")).toBeInTheDocument();
    expect(screen.getByText("Movies")).toBeInTheDocument();

    // View mode toggle: Grid -> List
    fireEvent.click(screen.getByRole("button", { name: "List View" }));
    expect(screen.getByTestId("exp-pages-table")).toBeInTheDocument();

    // Filter by search
    fireEvent.change(screen.getByLabelText("Search pages"), { target: { value: "Movies" } });
    expect(screen.queryByText("Mix")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search pages"), { target: { value: "" } });

    // Open New Page modal & submit
    fireEvent.click(screen.getByRole("button", { name: "+ New Page" }));
    expect(screen.getByRole("dialog", { name: "Create New Page" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Page Name"), { target: { value: "Kids Zone" } });
    expect((screen.getByLabelText("Page Slug") as HTMLInputElement).value).toBe("kids-zone");
    fireEvent.change(screen.getByLabelText("Thumbnail URL"), {
      target: { value: "https://cdn.example/kids.jpg" },
    });
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Animated series and family cinema" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create & Open Studio" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/admin/experience/pages"),
        expect.objectContaining({ method: "POST" }),
      );
    });

    // Delete page with confirmation
    fireEvent.click(screen.getByRole("button", { name: "Delete Movies" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm Delete" }));

    await waitFor(() => {
      expect(screen.queryByText("Movies")).not.toBeInTheDocument();
    });

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders /experience/studio with Back to Pages breadcrumb link", async () => {
    signInEditor();
    window.history.replaceState(null, "", "/experience/studio?pageSlug=movies&platform=web");

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = resolveFetchUrl(input);
      if (url.includes("/api/v1/admin/experience/pages")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/experience/history")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/experience")) {
        return jsonOk({
          id: "exp-s-1",
          pageSlug: "movies",
          platform: "web",
          status: "draft",
          version: 1,
          pageMeta: { pageName: "Movies", description: "Catalog films" },
          hero: null,
          sections: [],
          rails: [],
        });
      }
      if (url.includes("/api/v1/admin/collections")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/titles")) {
        return jsonOk({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 1 } });
      }
      return jsonOk({});
    });

    render(
      <AdminProviders>
        <ExperienceStudioPage />
      </AdminProviders>,
    );

    expect(await screen.findByRole("link", { name: /Back to Pages/i })).toHaveAttribute("href", "/experience");
    expect(await screen.findByTestId("exp-widget-toolbox")).toBeInTheDocument();
  });
});
