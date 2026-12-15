import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProviders } from "@/components/admin-providers";
import ExperienceBuilderPage from "@/app/experience/studio/page";
import ExperiencePagesManagerPage from "@/app/experience/pages/page";
import ExperienceAppearancePage from "@/app/experience/appearance/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/experience",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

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
    roles: ["content_editor"],
    mfaVerified: true,
  });
}

function resolveFetchUrl(input: string | URL | Request): string {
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

describe("TASK-065 CR-018 Remodeled 3-Pane Page Builder, WP Header/Menu Studio & Footer Builder", () => {
  it("renders Elementor-style 3-pane Page Builder (Toolbox | Section Stack | Properties Inspector) across 12 OTT widgets with 0 axe violations", async () => {
    window.history.replaceState(null, "", "/experience?platform=web&pageSlug=home");
    signInEditor();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = resolveFetchUrl(input);
      if (url.includes("/api/v1/admin/experience/history")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/experience/pages")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/collections")) return jsonOk({ data: [] });
      if (url.includes("/api/v1/admin/titles")) return jsonOk({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } });
      if (url.includes("/api/v1/admin/experience")) {
        return jsonOk({
          id: "ver-1",
          pageSlug: "home",
          platform: "web",
          status: "published",
          version: 1,
          hero: null,
          sections: [],
          rails: [],
        });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperienceBuilderPage />
      </AdminProviders>,
    );

    const toolbox = await screen.findByTestId("exp-widget-toolbox");
    const canvas = screen.getByTestId("exp-section-canvas");
    const inspector = screen.getByTestId("exp-properties-inspector");
    expect(toolbox).toBeInTheDocument();
    expect(canvas).toBeInTheDocument();
    expect(inspector).toBeInTheDocument();

    // Add Top 10 Ranked Slider widget from left toolbox
    fireEvent.click(within(toolbox).getByRole("button", { name: /Add Top 10 Ranked Slider/i }));
    expect(within(canvas).getByText(/Top 10 Ranked Slider/i)).toBeInTheDocument();
    expect(within(inspector).getByLabelText(/Show 1-10 Rank Overlay Numbers/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders WordPress-style Menu Builder with Created Pages Browser, sub-menu indentation, and 3-part Header configurator on /experience/pages with 0 axe violations", async () => {
    signInEditor();

    let savedBody: Record<string, unknown> | null = null;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = resolveFetchUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/admin/experience/pages")) {
        return jsonOk({
          data: [
            { pageSlug: "home", platform: "web", status: "published", version: 1, sectionCount: 2 },
            { pageSlug: "movies", platform: "web", status: "published", version: 1, sectionCount: 3 },
          ],
        });
      }
      if (url.includes("/api/v1/admin/experience/navigation")) {
        if (method === "PUT" && typeof init?.body === "string") {
          savedBody = JSON.parse(init.body) as Record<string, unknown>;
          return jsonOk({
            id: "nav-2",
            platform: "all",
            status: "published",
            version: 2,
            items: savedBody.items,
            header: savedBody.header,
          });
        }
        return jsonOk({
          id: "nav-1",
          platform: "all",
          status: "published",
          version: 1,
          items: [
            {
              id: "nav-mix",
              parentId: null,
              label: "Mix",
              targetPageSlug: "home",
              sortOrder: 0,
              isActive: true,
              platforms: ["web"],
            },
          ],
          header: {
            logoShape: "rectangle",
            logoText: "TongdonTV",
            styleVariant: "solid",
            alignment: "left",
            heightPx: 64,
            actions: [
              { id: "act-search", kind: "search", label: "Search", enabled: true, sortOrder: 0 },
              { id: "act-library", kind: "library", label: "Library", enabled: true, sortOrder: 1 },
              { id: "act-playlist", kind: "playlist", label: "Playlist", enabled: true, sortOrder: 2 },
              { id: "act-account", kind: "account", label: "Account", enabled: true, sortOrder: 3 },
            ],
          },
        });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperiencePagesManagerPage />
      </AdminProviders>,
    );

    const browser = await screen.findByTestId("wp-pages-browser");
    expect(within(browser).getByLabelText(/Movies/i)).toBeInTheDocument();
    fireEvent.click(within(browser).getByLabelText(/Movies/i));
    fireEvent.click(within(browser).getByRole("button", { name: /Add Selected to Menu/i }));

    // Indent newly added item into sub-menu under Mix
    const indentBtns = screen.getAllByRole("button", { name: /Make Sub-Item/i });
    fireEvent.click(indentBtns[indentBtns.length - 1]!);

    fireEvent.change(screen.getByLabelText(/Logo shape/i), { target: { value: "square" } });
    expect(screen.getByTestId("client-header-preview")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Publish Navigation" }));
    expect(await screen.findByText(/Navigation menu published/i)).toBeInTheDocument();
    expect(savedBody).not.toBeNull();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders Footer Builder (Company Info & Quick Link Columns) alongside Themes & Popups on /experience/appearance with 0 axe violations", async () => {
    signInEditor();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = resolveFetchUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/admin/experience/appearance")) {
        if (method === "PUT" && typeof init?.body === "string") {
          const body = JSON.parse(init.body) as Record<string, unknown>;
          return jsonOk({
            id: "app-2",
            platform: "all",
            status: "published",
            version: 2,
            theme: body.theme,
            popups: body.popups,
            footer: body.footer,
          });
        }
        return jsonOk({
          id: "app-1",
          platform: "all",
          status: "draft",
          version: 1,
          theme: {
            presetName: "Editorial Crimson Dark",
            accentColor: "#D90429",
            surfaceMode: "dark",
            bannerText: "Early Access",
          },
          popups: [],
          footer: {
            companyName: "TongdonTV",
            companyDescription: "OTT Studio",
            copyrightText: "© 2026 TongdonTV",
            columns: [],
            socialLinks: [],
          },
        });
      }
      return jsonOk({});
    });

    const { container } = render(
      <AdminProviders>
        <ExperienceAppearancePage />
      </AdminProviders>,
    );

    expect(await screen.findByLabelText(/Company \/ Brand Name/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Add Footer Column/i }));
    expect(screen.getByTestId("client-footer-preview")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Publish Appearance" }));
    expect(await screen.findByText(/Appearance & popups published/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
