import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const navMock = vi.hoisted(() => ({ pathname: "/content", search: "" }));

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => navMock.pathname,
  useSearchParams: () => new URLSearchParams(navMock.search),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import { AdminShell } from "@/components/admin-shell";
import MediaAssetsManagerPage from "@/app/content/assets/page";
import ContentStudioPage from "@/app/content/page";
import ExperienceStudioPage from "@/app/experience/studio/page";
import { ADMIN_NAVIGATION_TREE } from "@/lib/admin-navigation";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  navMock.pathname = "/content";
  navMock.search = "";
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

function createDataTransfer() {
  const store = new Map<string, string>();
  return {
    effectAllowed: "",
    dropEffect: "",
    setData: (key: string, value: string) => {
      store.set(key, value);
    },
    getData: (key: string) => store.get(key) ?? "",
  };
}

function fireDragOver(element: Element, dataTransfer: unknown, clientY: number) {
  const event = new MouseEvent("dragover", {
    bubbles: true,
    cancelable: true,
    clientY,
  });
  Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
  fireEvent(element, event);
}

function mockStudioApi(sections: unknown[] = []) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes("/api/v1/admin/experience/history")) return json({ data: [] });
    if (url.includes("/api/v1/admin/experience/pages")) return json({ data: [] });
    if (url.includes("/api/v1/admin/experience")) {
      return json({
        id: "exp-1",
        pageSlug: "home",
        platform: "web",
        status: "draft",
        version: 1,
        hero: null,
        sections,
        rails: [],
      });
    }
    if (url.includes("/api/v1/admin/collections")) return json({ data: [] });
    if (url.includes("/api/v1/admin/titles")) {
      return json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } });
    }
    return json({ data: [] });
  });
}

async function renderStudio(pathWithQuery: string) {
  window.history.replaceState(null, "", pathWithQuery);
  return render(
    <AdminProviders>
      <ExperienceStudioPage />
    </AdminProviders>,
  );
}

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

describe("CR-038 Admin UI cleanup", () => {
  it("shell removes Admin Studio sub-logo, menu descriptions, Level-3 kicker and duplicate header title", () => {
    signInEditor();
    navMock.pathname = "/content";
    const { container } = render(
      <AdminProviders>
        <AdminShell title="Content Studio" requiredRoles={["content_editor", "super_admin"]}>
          <div>Body</div>
        </AdminShell>
      </AdminProviders>,
    );

    expect(screen.queryByText("Admin Studio")).not.toBeInTheDocument();
    expect(screen.queryByText(/Level 3 · Sections/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Editorial Catalog/i)).not.toBeInTheDocument();
    expect(container.querySelector(".admin-logo-sub")).toBeNull();
    expect(container.querySelector(".admin-header-title")).toBeNull();
    expect(container.querySelector(".admin-subsidebar-item-desc")).toBeNull();

    const header = screen.getByRole("banner");
    expect(within(header).getByRole("navigation", { name: "Breadcrumb" })).toBeInTheDocument();
    const heading = within(header).getByRole("heading", { name: "Content Studio" });
    expect(heading).toHaveClass("sr-only");

    // Library-scoped context CTA.
    expect(within(header).getByRole("link", { name: "+ New Title" })).toHaveAttribute(
      "href",
      "/content/new?library=movies",
    );
  });

  it("shell resolves Person independently and offers + New Person", () => {
    signInEditor();
    navMock.pathname = "/content/persons";
    render(
      <AdminProviders>
        <AdminShell title="Persons" requiredRoles={["content_editor", "super_admin"]}>
          <div>Body</div>
        </AdminShell>
      </AdminProviders>,
    );
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "+ New Person" })).toHaveAttribute(
      "href",
      "/content/persons/new",
    );
  });

  it("navigation data has no descriptions and assets manager points at a real page", () => {
    for (const dock of ADMIN_NAVIGATION_TREE) {
      for (const l2 of dock.level2) {
        expect("description" in l2).toBe(false);
        for (const l3 of l2.level3 ?? []) {
          expect("description" in l3).toBe(false);
        }
      }
    }
    const content = ADMIN_NAVIGATION_TREE.find((m) => m.id === "content")!;
    const person = content.level2.find((i) => i.id === "cnt-person");
    expect(person?.level3.some((l) => l.href === "/content/collections?from=persons")).toBe(false);
    expect(person?.level3.some((l) => l.href === "/content/tags?from=persons")).toBe(true);
    const allHrefs = content.level2.flatMap((l2) => [l2.href, ...(l2.level3 ?? []).map((l3) => l3.href)]);
    expect(allHrefs).toContain("/content/assets");
    expect(allHrefs.some((h) => h.includes("section=assets"))).toBe(false);
  });

  it("Content Studio toolbar is icon-only with tooltips and library-scoped create/import", async () => {
    signInEditor();
    navMock.pathname = "/content/tv";
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/v1/admin/tags")) return json({ data: [] });
      if (url.includes("/api/v1/admin/collections")) return json({ data: [] });
      if (url.includes("/api/v1/admin/titles")) {
        return json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } });
      }
      return json({ data: [] });
    });

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    const toolbar = await screen.findByTestId("content-toolbar");
    const iconButtons = [
      "Select all matching",
      "Submit for review",
      "Bulk approve (0)",
      "Bulk publish (0)",
      "Send to draft (0)",
      "Territorial rights (0)",
      "Delete selected (0)",
      "Advanced filter",
    ];
    for (const name of iconButtons) {
      const btn = within(toolbar).getByRole("button", { name });
      expect(btn).toHaveAttribute("data-hint");
      expect(btn).toHaveAttribute("title");
      expect(btn.querySelector("svg")).not.toBeNull();
      expect(btn.textContent?.trim()).toBe("");
    }

    const importLink = within(toolbar).getByRole("link", { name: "Import TV Shows titles" });
    expect(importLink).toHaveAttribute("href", "/content/import-wizard?library=tv");
    expect(importLink).toHaveAttribute("data-hint");
    expect(importLink.textContent?.trim()).toBe("");

    const newDraft = within(toolbar).getByRole("link", { name: "New draft" });
    expect(newDraft).toHaveAttribute("href", "/content/new?library=tv");
    expect(newDraft).toHaveAttribute("data-hint");
    expect(newDraft.textContent?.trim()).toBe("");
  });

  it("Media & Assets Manager lists titles and opens an asset drawer", async () => {
    signInEditor();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const method = init?.method ?? "GET";
      if (method === "GET" && url.includes("/api/v1/admin/titles/t-1/assets")) {
        return json({
          data: [
            {
              id: "asset-1",
              titleId: "t-1",
              kind: "video_source",
              storageKey: "titles/t-1/source.mp4",
              processingStatus: "ready",
              durationSeconds: 120,
            },
          ],
        });
      }
      if (method === "GET" && url.includes("/api/v1/admin/titles")) {
        return json({
          data: [
            {
              id: "t-1",
              slug: "orbit-nine",
              type: "movie",
              title: "Orbit Nine",
              maturityRating: "pg13",
              editorialStatus: "draft",
              version: 1,
            },
          ],
          pagination: { total: 1, page: 1, limit: 100, pages: 1 },
        });
      }
      return json({ data: [] });
    });

    render(
      <AdminProviders>
        <MediaAssetsManagerPage />
      </AdminProviders>,
    );

    expect(await screen.findByTestId("media-assets-manager")).toBeInTheDocument();
    expect(screen.getByText("Global Media & Assets")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Open asset drawer for Orbit Nine" }));

    const drawer = await screen.findByTestId("asset-processing-drawer");
    expect(within(drawer).getAllByText("video_source").length).toBeGreaterThan(0);
    expect(within(drawer).getByText("titles/t-1/source.mp4")).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes("/api/v1/admin/titles/t-1/assets"))).toBe(true);
  });

  it("Widget Studio renames Section → Widget, has sticky panes, collapsible square thumbs, property tabs and header preview modal", async () => {
    signInEditor();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/v1/admin/experience/history")) return json({ data: [] });
      if (url.includes("/api/v1/admin/experience/pages")) return json({ data: [] });
      if (url.includes("/api/v1/admin/experience")) {
        return json({
          id: "exp-1",
          pageSlug: "home",
          platform: "web",
          status: "draft",
          version: 1,
          hero: null,
          sections: [],
          rails: [],
        });
      }
      if (url.includes("/api/v1/admin/collections")) return json({ data: [] });
      if (url.includes("/api/v1/admin/titles")) {
        return json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } });
      }
      return json({ data: [] });
    });

    const { container } = render(
      <AdminProviders>
        <ExperienceStudioPage />
      </AdminProviders>,
    );

    const toolbox = await screen.findByTestId("exp-widget-toolbox");
    expect(screen.getByRole("heading", { name: "Widget Studio" })).toBeInTheDocument();
    expect(screen.queryByText("3-Pane Widget Studio")).not.toBeInTheDocument();
    expect(screen.queryByText("Page Context & Target Bar")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Back to Pages/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Header & Menus" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Footer & Appearance" })).not.toBeInTheDocument();

    // Page chips are icon-only with tooltip hints, sharing the row with device preview.
    const pageTabs = screen.getByRole("navigation", { name: "Created pages" });
    const mixChip = within(pageTabs).getByRole("button", { name: "Mix" });
    expect(mixChip).toHaveAttribute("data-hint", "Mix");
    expect(mixChip.querySelector("svg")).not.toBeNull();
    expect(mixChip.textContent?.trim()).toBe("");
    expect(pageTabs.closest(".exp-studio-context-row")).not.toBeNull();
    expect(
      pageTabs.closest(".exp-studio-context-row")?.querySelector(".exp-device-icon-group"),
    ).not.toBeNull();

    expect(screen.getByText("Widget Toolbox")).toBeInTheDocument();
    expect(screen.getByText("Widget Properties")).toBeInTheDocument();
    expect(screen.getByText(/Widget Stack/)).toBeInTheDocument();
    expect(screen.queryByText("Section Toolbox")).not.toBeInTheDocument();
    expect(screen.queryByText("Section Properties Inspector")).not.toBeInTheDocument();

    // Toolbox + stack + properties panes all stay on screen; each scrolls inside its pane.
    expect(container.querySelectorAll(".exp-pane-sticky").length).toBeGreaterThanOrEqual(3);
    expect(container.querySelector(".exp-studio-page")).not.toBeNull();
    expect(container.querySelector(".exp-toolbox-pane")).not.toBeNull();
    expect(container.querySelector(".exp-toolbox-pane-card")).not.toBeNull();
    expect(container.querySelector(".exp-toolbox-panel")).not.toBeNull();
    expect(container.querySelector(".exp-stack-pane")).not.toBeNull();
    expect(container.querySelector(".exp-stack-form")).not.toBeNull();
    expect(
      container.querySelector(".exp-stack-pane .exp-section-canvas"),
    ).not.toBeNull();

    // 2-column square widget thumbnails.
    expect(toolbox.querySelector(".exp-toolbox-grid")).not.toBeNull();
    expect(toolbox.querySelector(".exp-widget-thumb")).not.toBeNull();

    // Categories expand / collapse.
    const heroCat = within(toolbox).getByRole("button", { name: /Heroes & Banners/i });
    expect(heroCat).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(heroCat);
    expect(heroCat).toHaveAttribute("aria-expanded", "false");
    expect(within(toolbox).queryByRole("button", { name: "Add Main Hero Banner" })).not.toBeInTheDocument();
    fireEvent.click(heroCat);
    expect(within(toolbox).getByRole("button", { name: "Add Main Hero Banner" })).toBeInTheDocument();

    // Device preview is not inline: header icon group opens a dimmed modal.
    expect(screen.queryByTestId("device-preview-desktop")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open desktop preview" }));
    const dialog = await screen.findByRole("dialog", { name: "Device layout preview" });
    expect(dialog.closest(".exp-device-preview-modal-backdrop")).not.toBeNull();
    expect(within(dialog).getByTestId("device-preview-desktop")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tablet preview" }));
    const tablet = within(dialog).getByTestId("device-preview-tablet");
    expect(tablet).toHaveClass("exp-device-frame--tablet");
    fireEvent.click(within(dialog).getByRole("button", { name: "TV preview" }));
    expect(within(dialog).getByTestId("device-preview-tv")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close device preview" }));
    expect(screen.queryByRole("dialog", { name: "Device layout preview" })).not.toBeInTheDocument();

    // Properties controls grouped into tabs.
    fireEvent.click(within(toolbox).getByRole("button", { name: "Add Top 10 Ranked Slider" }));
    const inspector = screen.getByTestId("exp-properties-inspector");
    const tablist = within(inspector).getByRole("tablist", { name: "Widget property groups" });
    expect(within(tablist).getByRole("tab", { name: "Content" })).toHaveAttribute("aria-selected", "true");
    expect(within(tablist).getByRole("tab", { name: "Layout" })).toBeInTheDocument();
    expect(within(tablist).getByRole("tab", { name: "Data" })).toBeInTheDocument();
    expect(within(tablist).getByRole("tab", { name: "Media" })).toBeInTheDocument();

    fireEvent.click(within(tablist).getByRole("tab", { name: "Layout" }));
    expect(within(tablist).getByRole("tab", { name: "Layout" })).toHaveAttribute("aria-selected", "true");
    expect(within(inspector).getByText("Card style")).toBeVisible();

    // Draggable page stack items carry a drag handle and drag styling hooks.
    const stack = screen.getByTestId("exp-section-canvas");
    expect(stack.querySelector(".exp-section-card")).not.toBeNull();
  });

  it("Widget Studio CSS: stack pane scrolls on overflow and thumbnails/toolbox are ~30% smaller", () => {
    const css = readFileSync(path.resolve(process.cwd(), "src/app/globals.css"), "utf8");
    expect(css).toMatch(/\.exp-stack-pane\s*\{[^}]*position:\s*sticky/s);
    expect(css).toMatch(/\.exp-stack-pane\s+\.exp-section-canvas\s*\{[^}]*overflow-y:\s*auto/s);
    expect(css).toMatch(/\.exp-stack-pane\s+\.exp-section-canvas\s*\{[^}]*max-height:/s);
    expect(css).toMatch(
      /\.admin-workspace\s+\.exp-3pane-builder,\s*\.exp-3pane-builder\s*\{[^}]*grid-template-columns:\s*minmax\(176px, 0\.56fr\)/s,
    );
    expect(css).toMatch(/\.exp-widget-thumb-icon svg\s*\{\s*width:\s*16px;\s*height:\s*16px;\s*\}/);
    expect(css).toMatch(/\.exp-widget-thumb-name\s*\{\s*font-size:\s*0\.68rem/);
    expect(css).toMatch(/\.exp-widget-thumb \.exp-widget-thumb-add\s*\{[^}]*width:\s*20px/s);

    // Desktop studio is viewport-locked; the Widget Toolbox scrolls inside its own panel.
    const studioBlock = css.slice(css.lastIndexOf("/* CR-038 follow-up 2"));
    expect(studioBlock).toMatch(
      /\.admin-main > \.exp-studio-page\s*\{[^}]*height:\s*calc\(100dvh - 58px\)/s,
    );
    expect(studioBlock).toMatch(
      /\.exp-studio-page \.exp-toolbox-panel\s*\{[^}]*overflow-y:\s*auto/s,
    );
    expect(studioBlock).toMatch(
      /\.exp-studio-page \.exp-stack-form \.exp-section-canvas\s*\{[^}]*overflow-y:\s*auto/s,
    );
    expect(studioBlock).toMatch(
      /\.exp-studio-page \.exp-3pane-builder > \.exp-pane-sticky\s*\{[^}]*height:\s*100%/s,
    );
  });

  it("Widget Studio drag-and-drop: adds widgets from toolbox, inserts before/after cards, reorders stack", async () => {
    signInEditor();
    mockStudioApi([]);
    const { container } = await renderStudio("/experience/studio?pageSlug=home&platform=web");
    const toolbox = await screen.findByTestId("exp-widget-toolbox");
    const canvas = screen.getByTestId("exp-section-canvas");

    // Drag a widget from the toolbox and drop on the empty canvas -> appended.
    const topTenThumb = within(toolbox)
      .getByText("Top 10 Ranked Slider")
      .closest(".exp-widget-thumb") as HTMLElement;
    const dt1 = createDataTransfer();
    fireEvent.dragStart(topTenThumb, { dataTransfer: dt1 });
    expect(dt1.effectAllowed).toBe("copy");
    fireEvent.dragOver(canvas, { dataTransfer: dt1 });
    fireEvent.drop(canvas, { dataTransfer: dt1 });
    let cards = Array.from(container.querySelectorAll(".exp-section-card"));
    expect(cards).toHaveLength(1);
    expect(cards[0]?.textContent).toContain("Top 10 IMDB Movies");

    // Drop a second widget over the top half of the first card -> inserted before it.
    const railThumb = within(toolbox)
      .getByText("Collection Card Rail")
      .closest(".exp-widget-thumb") as HTMLElement;
    const dt2 = createDataTransfer();
    fireEvent.dragStart(railThumb, { dataTransfer: dt2 });
    fireDragOver(cards[0]!, dt2, 0);
    expect(cards[0]).toHaveClass("exp-stack-drop-before");
    fireEvent.drop(cards[0]!, { dataTransfer: dt2, clientY: 0 });
    cards = Array.from(container.querySelectorAll(".exp-section-card"));
    expect(cards).toHaveLength(2);
    expect(cards[0]?.textContent).toContain("Trending Movies");
    expect(cards[1]?.textContent).toContain("Top 10 IMDB Movies");

    // Drop a third widget over the bottom half of the first card -> inserted after it.
    const gridThumb = within(toolbox)
      .getByText("Collection Grid")
      .closest(".exp-widget-thumb") as HTMLElement;
    const dt3 = createDataTransfer();
    fireEvent.dragStart(gridThumb, { dataTransfer: dt3 });
    cards[0]!.getBoundingClientRect = () =>
      ({ top: 100, bottom: 200, height: 100, left: 0, right: 100, width: 100, x: 0, y: 100, toJSON: () => ({}) }) as DOMRect;
    fireDragOver(cards[0]!, dt3, 180);
    expect(cards[0]).toHaveClass("exp-stack-drop-after");
    fireEvent.drop(cards[0]!, { dataTransfer: dt3 });
    cards = Array.from(container.querySelectorAll(".exp-section-card"));
    expect(cards).toHaveLength(3);
    expect(cards[0]?.textContent).toContain("Trending Movies");
    expect(cards[1]?.textContent).toContain("Catalog Grid");
    expect(cards[2]?.textContent).toContain("Top 10 IMDB Movies");

    // Reorder within the stack: drag the last card onto the first (top half) -> moved to top.
    const dt4 = createDataTransfer();
    fireEvent.dragStart(cards[2]!, { dataTransfer: dt4 });
    expect(dt4.effectAllowed).toBe("move");
    cards[0]!.getBoundingClientRect = () =>
      ({ top: 0, bottom: 100, height: 100, left: 0, right: 100, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    fireDragOver(cards[0]!, dt4, 10);
    expect(cards[0]).toHaveClass("exp-stack-drop-before");
    fireEvent.drop(cards[0]!, { dataTransfer: dt4 });
    cards = Array.from(container.querySelectorAll(".exp-section-card"));
    expect(cards[0]?.textContent).toContain("Top 10 IMDB Movies");
    expect(cards[1]?.textContent).toContain("Trending Movies");
    expect(cards[2]?.textContent).toContain("Catalog Grid");
  });

  it("Hero rule banner is hidden for Live TV and non-library pages, shown for catalog pages without a leading hero", async () => {
    signInEditor();
    mockStudioApi([]);

    for (const slug of ["live-tv", "genres", "playlist", "library"]) {
      await renderStudio(`/experience/studio?pageSlug=${slug}&platform=web`);
      await screen.findByTestId("exp-widget-toolbox");
      expect(screen.queryByText(/Client rule:/)).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Add Hero Banner at Top/i })).not.toBeInTheDocument();
      cleanup();
    }

    await renderStudio("/experience/studio?pageSlug=movies&platform=web");
    await screen.findByTestId("exp-widget-toolbox");
    expect(screen.getByText(/Client rule: Catalog pages begin with a/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Add Hero Banner at Top/i })).toBeInTheDocument();
  });
});
