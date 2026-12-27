import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({
  params: { projectId: "" } as { projectId?: string },
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/experience/font-studio",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
  useParams: () => nav.params,
}));

import { AdminProviders } from "@/components/admin-providers";
import FontStudioProjectsPage from "@/app/experience/font-studio/page";
import FontStudioEditorPage from "@/app/experience/font-studio/[projectId]/page";
import {
  DEFAULT_PREVIEW_PAGES,
  FONT_STUDIO_ROLES,
  SECTION_TYPE_OPTIONS,
  createDefaultTypographyConfig,
  createSampleSection,
  sectionTypeOptionsForPage,
} from "@/lib/font-studio/defaults";
import { availableSectionTypesForPage, starterWidgetForPage } from "@/lib/experience-helpers";
import {
  buildProjectCss,
  hoverEffectClass,
  mergeTypographyConfig,
  normalizeTypographyConfig,
  serializeProjectConfig,
  snapshotLayers,
  typographyConfigToCssText,
  typographyConfigToStyle,
} from "@/lib/font-studio/engine";
import {
  discoverFontFiles,
  resolveFontFile,
} from "@/lib/font-studio/font-discovery";
import { BUILT_IN_PRESETS, applyPresetConfig, createCustomPreset, presetCategories } from "@/lib/font-studio/presets";
import {
  applyProjectTypography,
  createProjectRecord,
  deleteCustomPresetRecord,
  deleteProjectRecord,
  duplicateProjectRecord,
  getAppliedSnapshot,
  listCustomFontRecords,
  loadCustomPresets,
  loadProject,
  loadProjects,
  projectAppliedState,
  projectSaveState,
  saveCustomFontFile,
  saveCustomPresetRecord,
  saveProjectDraft,
  setProjectArchived,
} from "@/lib/font-studio/storage";
import { ADMIN_NAVIGATION_TREE, resolveActiveLevel2 } from "@/lib/admin-navigation";
import { WIZARD_TABS } from "@/components/font-studio/font-wizard";
import { buildOttOverrideCss, previewKindForSection } from "@/components/font-studio/font-preview";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const DISCOVERED_FONT = {
  id: "repo-assets:victory-striker-sans-demo.otf",
  family: "Victory Striker Sans Demo",
  displayName: "Victory Striker Sans Demo",
  fileName: "Victory Striker Sans Demo.otf",
  source: "repo-assets",
  format: "opentype",
  url: "/api/fonts/file?source=repo-assets&file=Victory%20Striker%20Sans%20Demo.otf",
  sizeBytes: 12345,
};

function installFetchMock(options: { sections?: unknown[] } = {}): void {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const rawUrl =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(rawUrl, "http://localhost");
    if (url.pathname === "/api/fonts") {
      return new Response(JSON.stringify({ fonts: [DISCOVERED_FONT] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (url.pathname === "/api/v1/admin/experience" && url.searchParams.has("pageSlug")) {
      const sections = options.sections ?? [
        {
          id: "sec-admin-hero",
          type: "main_banner",
          title: "Admin Home Hero",
          headline: "Admin Authored Headline",
          subheadline: "Loaded from the Admin experience API.",
          items: [],
        },
      ];
      return new Response(
        JSON.stringify({
          id: "exp-home",
          pageSlug: "home",
          platform: "web",
          hero: null,
          sections,
          rails: [],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    return new Response(
      JSON.stringify({
        error: { code: "ERR_NOT_MOCKED", message: "Not mocked in this test", correlationId: "t" },
      }),
      { status: 404, headers: { "content-type": "application/json" } },
    );
  });
}

function setEditorSession(): void {
  useAdminSessionStore.getState().setSession({
    user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
    accessToken: "editor-jwt",
    refreshToken: "rt-1",
    roles: ["content_editor", "super_admin"],
    mfaVerified: true,
  });
}

function installMemoryStorage(): void {
  // jsdom in this repo's vitest setup does not expose window.localStorage
  // (opaque origin), so install an in-memory Storage for Font Studio tests.
  const data = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
    setItem: (key: string, value: string) => {
      data.set(key, String(value));
    },
  };
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
}

beforeEach(() => {
  installMemoryStorage();
  nav.push.mockReset();
  nav.params = { projectId: "" };
});

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
  if (typeof window.localStorage?.clear === "function") window.localStorage.clear();
});

describe("Font Studio engine, presets and storage", () => {
  it("exposes 8 typography roles, section types and preview pages from the existing app data", () => {
    expect(FONT_STUDIO_ROLES).toHaveLength(8);
    expect(FONT_STUDIO_ROLES.map((role) => role.id)).toEqual([
      "sectionTitle",
      "sectionSubtitle",
      "eyebrow",
      "cardTitle",
      "cardMeta",
      "badge",
      "ctaLabel",
      "footerText",
    ]);
    expect(SECTION_TYPE_OPTIONS.length).toBeGreaterThan(5);
    expect(DEFAULT_PREVIEW_PAGES.map((page) => page.slug)).toContain("home");
    expect(WIZARD_TABS.map((tab) => tab.id)).toEqual([
      "typography",
      "formatting",
      "colour",
      "effects",
      "stroke",
      "background",
      "layout",
      "transform",
      "decorations",
      "animation",
      "presets",
    ]);
  });

  it("converts a typography config into inline styles and portable CSS", () => {
    const config = mergeTypographyConfig(createDefaultTypographyConfig("sectionTitle"), {
      fontFamily: "Montserrat",
      fontSize: 48,
      fontWeight: 800,
      letterSpacing: 1.5,
      textTransform: "uppercase",
      gradientEnabled: true,
      gradientFrom: "#56C2FF",
      gradientTo: "#FF4D63",
      gradientAngle: 90,
      strokeEnabled: true,
      strokeWidth: 2,
      shadowEnabled: true,
      shadowBlur: 12,
      shadowOffsetY: 4,
      backgroundEnabled: true,
      backgroundColor: "#0C0C0C",
      backgroundOpacity: 0.5,
      paddingX: 12,
      paddingY: 6,
      translateX: 4,
      translateY: -2,
      scale: 1.1,
      rotate: 3,
      skewX: -2,
      decorationLine: "underline",
      accentBarEnabled: true,
      entrance: "slide-up",
      entranceDurationMs: 700,
      loop: "pulse",
      hoverEffect: "lift",
    });

    const style = typographyConfigToStyle(config);
    expect(style.fontFamily).toContain('"Montserrat"');
    expect(style.fontSize).toBe("48px");
    expect(style.fontWeight).toBe(800);
    expect(style.letterSpacing).toBe("1.5px");
    expect(style.textTransform).toBe("uppercase");
    expect(style.color).toBe("transparent");
    expect(style.backgroundImage).toContain("linear-gradient(90deg, #56C2FF, #FF4D63)");
    expect(style.WebkitTextStroke).toBe("2px rgb(255, 255, 255)");
    expect(style.textShadow).toContain("0px 4px 12px");
    expect(style.borderLeft).toContain("solid");
    expect(style.transform).toContain("translate(4px, -2px)");
    expect(style.transform).toContain("scale(1.1)");
    expect(style.transform).toContain("rotate(3deg)");
    expect(style.transform).toContain("skewX(-2deg)");
    expect(style.textDecorationLine).toBe("underline");
    expect(String(style.animation)).toContain("td-fs-slide-up 700ms");
    expect(String(style.animation)).toContain("td-fs-pulse");
    expect(hoverEffectClass("lift")).toBe("fs-hover-lift");

    const css = typographyConfigToCssText(config, ".hero-title");
    expect(css).toContain(".hero-title {");
    expect(css).toContain("font-size: 48px;");
    expect(css).toContain("font-weight: 800;");
    expect(css).toContain("-webkit-text-stroke:");
    expect(css).toContain(".hero-title:hover {");
    expect(css).toContain("translate: 0 -3px;");
  });

  it("clamps out-of-range values and detects layer changes by snapshot", () => {
    const normalized = normalizeTypographyConfig({
      ...createDefaultTypographyConfig("cardTitle"),
      fontWeight: 1234,
      fontSize: 9999,
      lineHeight: 0,
      textOpacity: 4,
      scale: 99,
    });
    expect(normalized.fontWeight).toBe(900);
    expect(normalized.fontSize).toBe(240);
    expect(normalized.lineHeight).toBe(0.6);
    expect(normalized.textOpacity).toBe(1);
    expect(normalized.scale).toBe(6);

    const project = createProjectRecord({ name: "Snapshot Project" });
    const before = snapshotLayers(project.layers);
    const changed = project.layers.map((layer) =>
      layer.id === "sectionTitle"
        ? { ...layer, config: { ...layer.config, fontSize: 50 } }
        : layer,
    );
    expect(snapshotLayers(changed)).not.toBe(before);
  });

  it("ships built-in presets and merges them without wiping unrelated layer fields", () => {
    expect(BUILT_IN_PRESETS.length).toBeGreaterThanOrEqual(10);
    expect(presetCategories(BUILT_IN_PRESETS)).toContain("Display");
    const base = createDefaultTypographyConfig("sectionTitle", {
      visible: true,
      maxLines: 4,
    } as never);
    const cinematic = BUILT_IN_PRESETS.find((preset) => preset.id === "preset-cinematic-title")!;
    const applied = applyPresetConfig(base, cinematic);
    expect(applied.fontFamily).toBe("Montserrat");
    expect(applied.fontWeight).toBe(800);
    expect(applied.entrance).toBe("slide-up");
    expect(applied.maxLines).toBe(4); // untouched by the partial preset
    expect(applied.color).toBe("#FFFFFF");

    const custom = createCustomPreset("  My Title  ", applied, {
      description: "House style",
      category: "Custom",
    });
    expect(custom.name).toBe("My Title");
    expect(custom.builtIn).toBe(false);
    expect(custom.description).toBe("House style");
    expect(custom.config.fontSize).toBe(applied.fontSize);
  });

  it("builds reusable project CSS and JSON for a project", () => {
    const project = createProjectRecord({ name: "Hero Project", sectionType: "main_banner" });
    const css = buildProjectCss(project);
    expect(css).toContain("/* TongdonTV Font Studio · Hero Project */");
    expect(css).toContain("@keyframes td-fs-fade");
    expect(css).toContain(".td-fs-sectionTitle {");
    const json = JSON.parse(serializeProjectConfig(project)) as {
      $schema: string;
      layers: Array<{ id: string }>;
    };
    expect(json.$schema).toBe("tongdontv.font-studio/v1");
    expect(json.layers).toHaveLength(8);
  });

  it("tracks draft, saved, applied and outdated states and cleans up on delete", () => {
    const created = createProjectRecord({
      name: "Lifecycle",
      description: "State machine",
      sectionType: "main_banner",
      targetPageSlug: "home",
    });
    expect(projectSaveState(created)).toBe("draft");
    expect(projectAppliedState(created)).toBe("never");

    const saved = saveProjectDraft(created);
    expect(projectSaveState(saved)).toBe("saved");
    expect(projectAppliedState(saved)).toBe("never");
    expect(saved.savedAt).not.toBeNull();

    const modified: typeof saved = {
      ...saved,
      layers: saved.layers.map((layer) =>
        layer.id === "sectionTitle" ? { ...layer, config: { ...layer.config, fontSize: 44 } } : layer,
      ),
    };
    expect(projectSaveState(modified)).toBe("modified");
    expect(projectAppliedState(modified)).toBe("never");

    const applied = applyProjectTypography(modified);
    expect(projectSaveState(applied)).toBe("saved");
    expect(projectAppliedState(applied)).toBe("applied");
    const snapshot = getAppliedSnapshot(applied.id);
    expect(snapshot?.layers.find((layer) => layer.id === "sectionTitle")?.config.fontSize).toBe(44);

    const afterApplyEdit: typeof applied = {
      ...applied,
      layers: applied.layers.map((layer) =>
        layer.id === "sectionTitle" ? { ...layer, config: { ...layer.config, fontSize: 46 } } : layer,
      ),
    };
    expect(projectSaveState(afterApplyEdit)).toBe("modified");
    expect(projectAppliedState(afterApplyEdit)).toBe("outdated");

    const copy = duplicateProjectRecord(applied.id);
    expect(copy).not.toBeNull();
    expect(copy!.id).not.toBe(applied.id);
    expect(copy!.name).toBe("Lifecycle (Copy)");
    expect(projectSaveState(copy!)).toBe("draft");
    expect(loadProjects()).toHaveLength(2);

    setProjectArchived(copy!.id, true);
    expect(loadProject(copy!.id)?.archived).toBe(true);
    setProjectArchived(copy!.id, false);
    expect(loadProject(copy!.id)?.archived).toBe(false);

    deleteProjectRecord(applied.id);
    expect(loadProject(applied.id)).toBeNull();
    expect(getAppliedSnapshot(applied.id)).toBeNull();

    const preset = createCustomPreset("Stored Preset", createDefaultTypographyConfig("cardTitle"));
    saveCustomPresetRecord(preset);
    expect(loadCustomPresets().map((item) => item.id)).toContain(preset.id);
    deleteCustomPresetRecord(preset.id);
    expect(loadCustomPresets()).toHaveLength(0);
  });

  it("degrades gracefully for custom fonts when IndexedDB is unavailable", async () => {
    expect(await listCustomFontRecords()).toEqual([]);
    const file = new File([new Uint8Array([1, 2, 3])], "My Font.otf", { type: "font/otf" });
    expect(await saveCustomFontFile(file)).toBeNull();
  });
});

describe("Font Studio discovery, preview overrides and navigation", () => {
  it("discovers real project fonts and blocks unsafe font file paths", () => {
    const discovered = discoverFontFiles();
    const families = discovered.map((font) => font.family);
    expect(families).toContain("Victory Striker Sans Demo");
    expect(families).toContain("Inter Regular");
    expect(families).toContain("Montserrat SemiBold");
    expect(discovered.some((font) => font.source === "desktop-assets")).toBe(true);
    const victory = discovered.find((font) => font.family === "Victory Striker Sans Demo")!;
    expect(victory.source).toBe("repo-assets");
    expect(victory.format).toBe("opentype");
    // Duplicate discovery (root assets vs lowercase assets) must collapse to one entry.
    expect(discovered.filter((font) => font.family === "Victory Striker Sans Demo")).toHaveLength(1);

    const resolved = resolveFontFile("repo-assets", "Victory Striker Sans Demo.otf");
    expect(resolved?.fileName).toBe("Victory Striker Sans Demo.otf");
    expect(resolved?.contentType).toBe("font/otf");
    expect(resolveFontFile("repo-assets", "../package.json")).toBeNull();
    expect(resolveFontFile("repo-assets", "..\\package.json")).toBeNull();
    expect(resolveFontFile("repo-assets", "/etc/passwd")).toBeNull();
    expect(resolveFontFile("repo-assets", "Readme.txt")).toBeNull();
    expect(resolveFontFile("unknown-source", "Inter.ttf")).toBeNull();
  });

  it("generates scoped override CSS for real OTT components", () => {
    const project = createProjectRecord({ name: "Overrides" });
    const mutate = (id: string, patch: Record<string, unknown>) =>
      project.layers.map((layer) =>
        layer.id === id ? { ...layer, config: { ...layer.config, ...patch } } : layer,
      );
    let layers = mutate("sectionTitle", { fontSize: 52 });
    layers = layers.map((layer) =>
      layer.id === "ctaLabel" ? { ...layer, config: { ...layer.config, hoverEffect: "glow" } } : layer,
    );

    expect(previewKindForSection(createSampleSection("main_banner"))).toBe("hero");
    expect(previewKindForSection(createSampleSection("main_card_slider"))).toBe("slider");
    expect(previewKindForSection(createSampleSection("collection_rail"))).toBe("blocks");

    const heroCss = buildOttOverrideCss(layers, "hero");
    expect(heroCss).toContain('.fs-preview[data-preview-kind="hero"] .main-hero-banner__headline');
    expect(heroCss).toContain("font-size: 52px;");
    expect(heroCss).toContain(".main-hero-banner__cta:hover");
    expect(heroCss).toContain("drop-shadow");
    expect(heroCss).not.toContain(".main-hero-banner__subheadline {\n  font-size: 52px");

    const sliderCss = buildOttOverrideCss(layers, "slider");
    expect(sliderCss).toContain(".fs-ott-slider-title");
    expect(sliderCss).toContain(".fs-ott-slider-card-title");
    expect(sliderCss).not.toContain(".main-card-slider__headline");
  });

  it("restricts section types to what each storefront page can render", () => {
    const home = availableSectionTypesForPage("home");
    expect(home).toEqual(
      expect.arrayContaining(["main_banner", "main_card_slider", "continue_watching"]),
    );
    expect(home).not.toContain("tvshow_season");
    expect(home).not.toContain("live_tv_guide");

    const movies = availableSectionTypesForPage("movies");
    expect(movies).toContain("top_ten_slider");
    expect(movies).not.toContain("continue_watching");

    const tv = availableSectionTypesForPage("tv-shows");
    expect(tv).toEqual(
      expect.arrayContaining([
        "vertical_thumbnail_banner",
        "tvshow_season",
        "tvshow_tab",
        "continue_watching",
      ]),
    );
    expect(tv).not.toContain("live_tv_guide");

    const videos = availableSectionTypesForPage("videos");
    expect(videos).toContain("simple_banner");
    expect(videos).not.toContain("main_card_slider");
    expect(videos).not.toContain("tvshow_tab");

    const live = availableSectionTypesForPage("live-tv");
    expect(live).toContain("live_tv_guide");
    expect(live).not.toContain("main_card_slider");
    expect(live).not.toContain("continue_watching");

    // Unknown pages fall back to the generic catalog set.
    expect(availableSectionTypesForPage("summer-campaign")).toContain("collection_rail");
    expect(availableSectionTypesForPage("summer-campaign")).not.toContain("live_tv_guide");

    expect(starterWidgetForPage("home")).toBe("main_banner");
    expect(starterWidgetForPage("movies")).toBe("main_card_slider");
    expect(starterWidgetForPage("tv-shows")).toBe("vertical_thumbnail_banner");
    expect(starterWidgetForPage("videos")).toBe("simple_banner");
    expect(starterWidgetForPage("live-tv")).toBe("live_tv_guide");
    expect(sectionTypeOptionsForPage("live-tv").map((option) => option.value)).toEqual(live);
  });

  it("resolves the Font Studio navigation entry for list and editor routes", () => {
    const experience = ADMIN_NAVIGATION_TREE.find((module) => module.id === "experience")!;
    const entry = experience.level2.find((item) => item.id === "exp-fonts");
    expect(entry?.label).toBe("Font Studio");
    expect(resolveActiveLevel2(experience, "/experience/font-studio").id).toBe("exp-fonts");
    expect(resolveActiveLevel2(experience, "/experience/font-studio/fsp-abc123").id).toBe("exp-fonts");
    expect(resolveActiveLevel2(experience, "/experience/studio").id).toBe("exp-builder");
  });
});

describe("Font Studio project list page", () => {
  it("creates a project from the New Project modal and routes to the editor", async () => {
    installFetchMock();
    setEditorSession();
    render(
      <AdminProviders>
        <FontStudioProjectsPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("No font projects yet")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "New Project" })[0]!);
    const dialog = screen.getByRole("dialog", { name: "New Font Project" });

    // Empty name is rejected with an inline error instead of creating a project.
    fireEvent.click(within(dialog).getByRole("button", { name: "Create & Open Editor" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Give the project a name");
    expect(nav.push).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText("Project name"), {
      target: { value: "Home Hero Cinematic" },
    });
    fireEvent.change(within(dialog).getByLabelText("Description"), {
      target: { value: "Sunday night promo" },
    });
    fireEvent.change(within(dialog).getByLabelText("Section type"), {
      target: { value: "main_card_slider" },
    });
    fireEvent.change(within(dialog).getByLabelText("Target page"), {
      target: { value: "movies" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create & Open Editor" }));

    expect(nav.push).toHaveBeenCalledTimes(1);
    const target = nav.push.mock.calls[0]![0] as string;
    expect(target).toMatch(/^\/experience\/font-studio\/fsp-/);
    const stored = loadProjects();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      name: "Home Hero Cinematic",
      description: "Sunday night promo",
      sectionType: "main_card_slider",
      targetPageSlug: "movies",
    });
  });

  it("supports search, filters, duplicate, archive, bulk actions, preview and delete", async () => {
    installFetchMock();
    setEditorSession();
    const alpha = createProjectRecord({ name: "Alpha Hero", sectionType: "main_banner" });
    const beta = createProjectRecord({ name: "Beta Rail", sectionType: "collection_rail" });
    saveProjectDraft(alpha);

    render(
      <AdminProviders>
        <FontStudioProjectsPage />
      </AdminProviders>,
    );

    const list = await screen.findByRole("list", { name: "Font Studio projects" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    // Alpha was saved, Beta is still a draft.
    expect(within(list).getAllByText("Saved").length).toBeGreaterThanOrEqual(1);
    expect(within(list).getAllByText("Draft").length).toBeGreaterThanOrEqual(1);

    // Search narrows to one card.
    fireEvent.change(screen.getByLabelText("Search projects"), { target: { value: "rail" } });
    expect(within(screen.getByRole("list", { name: "Font Studio projects" })).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Beta Rail")).toBeInTheDocument();
    expect(screen.queryByText("Alpha Hero")).not.toBeInTheDocument();

    // Status filter + no matches.
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "saved" } });
    expect(screen.getByText("No projects match the current search or status filter.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search projects"), { target: { value: "" } });
    expect(within(screen.getByRole("list", { name: "Font Studio projects" })).getAllByRole("listitem")).toHaveLength(1);
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "all" } });
    expect(within(screen.getByRole("list", { name: "Font Studio projects" })).getAllByRole("listitem")).toHaveLength(2);

    // Sort by name descending puts Beta first.
    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "name_desc" } });
    expect(within(screen.getByRole("list", { name: "Font Studio projects" })).getAllByRole("listitem")[0]).toHaveTextContent("Beta Rail");
    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "name_asc" } });
    expect(within(screen.getByRole("list", { name: "Font Studio projects" })).getAllByRole("listitem")[0]).toHaveTextContent("Alpha Hero");

    // List layout toggle.
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByRole("list", { name: "Font Studio projects" })).toHaveClass("fs-project-list");
    fireEvent.click(screen.getByRole("button", { name: "Grid" }));
    expect(screen.getByRole("list", { name: "Font Studio projects" })).toHaveClass("fs-project-grid");

    // Preview modal shows the live preview for the project.
    const alphaCard = within(screen.getByRole("list", { name: "Font Studio projects" }))
      .getAllByRole("listitem")
      .find((item) => item.textContent?.includes("Alpha Hero"))!;
    fireEvent.click(within(alphaCard).getByRole("button", { name: "Preview" }));
    const previewDialog = await screen.findByRole("dialog", { name: /Preview · Alpha Hero/ });
    expect(within(previewDialog).getByLabelText("All layers preview")).toBeInTheDocument();
    fireEvent.click(within(previewDialog).getByRole("button", { name: "Mobile" }));
    expect(previewDialog.querySelector(".fs-preview")).toHaveAttribute("data-preview-device", "mobile");
    fireEvent.click(within(previewDialog).getByRole("button", { name: "Close preview" }));
    expect(screen.queryByRole("dialog", { name: /Preview · Alpha Hero/ })).not.toBeInTheDocument();

    // Duplicate.
    fireEvent.click(within(alphaCard).getByRole("button", { name: "Duplicate" }));
    expect(loadProjects()).toHaveLength(3);
    expect(screen.getByText("Alpha Hero (Copy)")).toBeInTheDocument();

    // Select all -> archive selected (bulk).
    fireEvent.click(screen.getByRole("checkbox", { name: /Select all \(3\)/ }));
    expect(screen.getByText("3 selected")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Archive selected" }));
    expect(loadProjects().every((project) => project.archived)).toBe(true);
    expect(screen.getByText("0 selected")).toBeInTheDocument();

    // Archived filter shows only archived projects; restore selected.
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "archived" } });
    expect(within(screen.getByRole("list", { name: "Font Studio projects" })).getAllByRole("listitem")).toHaveLength(3);
    fireEvent.click(screen.getByRole("checkbox", { name: /Select all \(3\)/ }));
    fireEvent.click(screen.getByRole("button", { name: "Restore selected" }));
    expect(loadProjects().some((project) => project.archived)).toBe(false);

    // Delete a single project via the confirmation dialog.
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "all" } });
    const betaCard = within(screen.getByRole("list", { name: "Font Studio projects" }))
      .getAllByRole("listitem")
      .find((item) => item.textContent?.includes("Beta Rail"))!;
    fireEvent.click(within(betaCard).getByRole("button", { name: "Delete" }));
    const deleteDialog = screen.getByRole("dialog", { name: "Delete project?" });
    expect(within(deleteDialog).getByText(/Beta Rail/)).toBeInTheDocument();
    fireEvent.click(within(deleteDialog).getByRole("button", { name: "Delete permanently" }));
    expect(loadProjects().some((project) => project.id === beta.id)).toBe(false);
    expect(screen.queryByText("Beta Rail")).not.toBeInTheDocument();
  });
});

describe("Font Studio editor workspace", () => {
  it("shows a missing-project state for unknown ids", async () => {
    installFetchMock();
    setEditorSession();
    nav.params = { projectId: "fsp-missing" };
    render(
      <AdminProviders>
        <FontStudioEditorPage />
      </AdminProviders>,
    );
    expect(await screen.findByText("Project not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Font Studio" })).toHaveAttribute(
      "href",
      "/experience/font-studio",
    );
  });

  it("edits typography live, switches devices, undoes/resets, saves, applies and stores presets", async () => {
    installFetchMock();
    setEditorSession();
    const project = createProjectRecord({
      name: "Hero Cinematic",
      description: "Home hero typography",
      sectionType: "main_banner",
      targetPageSlug: "home",
    });
    nav.params = { projectId: project.id };

    const { container } = render(
      <AdminProviders>
        <FontStudioEditorPage />
      </AdminProviders>,
    );

    // Toolbar, fonts discovery and live preview with the real Admin hero section.
    expect(await screen.findByDisplayValue("Hero Cinematic")).toBeInTheDocument();
    expect(await screen.findByText("Admin Authored Headline")).toBeInTheDocument();
    expect(screen.getByText("Saved · Draft")).toBeInTheDocument();
    expect(screen.getByText("Applied · Not applied")).toBeInTheDocument();
    expect(screen.getByText("Draft — not saved yet")).toBeInTheDocument();

    const sectionSelect = screen.getByLabelText("Section") as HTMLSelectElement;
    expect(within(sectionSelect).getByRole("option", { name: /Admin Home Hero/ })).toBeInTheDocument();
    expect(
      within(sectionSelect).getByRole("option", { name: /Sample section · Main Hero Banner/ }),
    ).toBeInTheDocument();

    // All 11 wizard tabs are present.
    expect(screen.getAllByRole("tab")).toHaveLength(11);
    expect(screen.getByRole("tab", { name: "Typography" })).toHaveAttribute("aria-selected", "true");

    // Discovered fonts appear in the family picker.
    const familySelect = screen.getByLabelText("Font family");
    expect(
      within(familySelect).getByRole("option", { name: /Victory Striker Sans Demo/ }),
    ).toBeInTheDocument();

    // Font preview cards and layers exist for all 8 roles.
    const fontCards = screen.getByRole("list", { name: "Font preview cards" });
    expect(within(fontCards).getAllByRole("listitem")).toHaveLength(8);

    // Live typography edit updates the preview immediately.
    const sizeInput = screen.getByLabelText("Font size") as HTMLInputElement;
    expect(sizeInput.value).toBe("34");
    fireEvent.change(sizeInput, { target: { value: "48" } });
    expect(sizeInput.value).toBe("48");
    const canvasSample = container.querySelector(
      '[data-canvas-layer="sectionTitle"] .fs-canvas-sample',
    ) as HTMLElement | null;
    expect(canvasSample?.style.fontSize).toBe("48px");
    expect(screen.getByText("Saved · Draft")).toBeInTheDocument();

    // Undo restores the previous value, Redo re-applies it.
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect((screen.getByLabelText("Font size") as HTMLInputElement).value).toBe("34");
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect((screen.getByLabelText("Font size") as HTMLInputElement).value).toBe("48");

    // Reset layer restores the role default.
    fireEvent.click(screen.getByRole("button", { name: "Reset layer" }));
    expect((screen.getByLabelText("Font size") as HTMLInputElement).value).toBe("34");

    // Device switcher resizes the live preview.
    const preview = container.querySelector(".fs-preview") as HTMLElement;
    expect(preview).toHaveAttribute("data-preview-device", "desktop");
    fireEvent.click(screen.getByRole("button", { name: "Mobile" }));
    expect(container.querySelector(".fs-preview")).toHaveAttribute("data-preview-device", "mobile");
    fireEvent.click(screen.getByRole("button", { name: "Web Tablet" }));
    expect(container.querySelector(".fs-preview")).toHaveAttribute("data-preview-device", "tablet");
    expect(screen.getByRole("button", { name: "Web Tablet" })).toHaveAttribute("aria-pressed", "true");

    // Formatting-sensitive tabs are context aware: Colour -> enable gradient shows gradient fields.
    fireEvent.click(screen.getByRole("tab", { name: "Colour" }));
    expect(screen.getByRole("tab", { name: "Colour" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByLabelText("Gradient from")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Gradient text fill"));
    expect(screen.getByLabelText("Gradient from")).toBeInTheDocument();
    expect(screen.getByLabelText("Gradient angle slider")).toBeInTheDocument();

    // Effects tab: toggle drop shadow and change a colour value.
    fireEvent.click(screen.getByRole("tab", { name: "Effects" }));
    expect(screen.queryByLabelText("Shadow blur slider")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Drop shadow"));
    expect(screen.getByLabelText("Shadow blur slider")).toBeInTheDocument();

    // Animation tab: change entrance + hover and see it reflected in the preview card class.
    fireEvent.click(screen.getByRole("tab", { name: "Animation" }));
    fireEvent.change(screen.getByLabelText("Entrance animation"), {
      target: { value: "slide-up" },
    });
    fireEvent.change(screen.getByLabelText("Hover effect"), { target: { value: "lift" } });
    const activeCardSample = container.querySelector(
      ".fs-font-card.is-active .fs-font-card-sample",
    ) as HTMLElement;
    expect(activeCardSample.className).toContain("fs-hover-lift");

    // Locked layers disable edits until unlocked.
    fireEvent.click(screen.getAllByLabelText("Lock Section Title layer")[0]!);
    expect(container.querySelector(".fs-lock-notice")).toHaveTextContent(/Section Title.*is locked/);
    const fieldset = container.querySelector(".fs-wizard-fieldset") as HTMLFieldSetElement;
    expect(fieldset).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Unlock layer" }));
    expect((container.querySelector(".fs-wizard-fieldset") as HTMLFieldSetElement).disabled).toBe(false);

    // Layer visibility toggles on the font card and hides it from the canvas strip.
    fireEvent.click(within(fontCards).getAllByLabelText("Hide Section Title layer")[0]!);
    expect(container.querySelector('[data-canvas-layer="sectionTitle"]')).toBeNull();

    // Presets tab lists built-in presets; applying one changes the layer config.
    fireEvent.click(screen.getByRole("tab", { name: "Presets" }));
    expect(screen.getByText("Cinematic Title")).toBeInTheDocument();
    const presetCard = screen.getByText("Cinematic Title").closest("article")!;
    fireEvent.click(within(presetCard).getByRole("button", { name: "Details" }));
    expect(within(presetCard).getByText("Montserrat · 800")).toBeInTheDocument();
    fireEvent.click(within(presetCard).getByRole("button", { name: "Apply" }));
    expect(loadProject(project.id)?.layers.find((layer) => layer.id === "sectionTitle")?.config.fontFamily).toBe(
      "Montserrat",
    );

    // Save Preset stores a custom preset in this browser.
    fireEvent.click(screen.getByRole("button", { name: "Save Preset" }));
    const presetDialog = screen.getByRole("dialog", { name: "Save Preset" });
    fireEvent.change(within(presetDialog).getByLabelText("Preset name"), {
      target: { value: "House Hero" },
    });
    fireEvent.change(within(presetDialog).getByLabelText("Description"), {
      target: { value: "Montserrat hero for Sunday promos" },
    });
    fireEvent.click(within(presetDialog).getByRole("button", { name: "Save Preset" }));
    expect(screen.queryByRole("dialog", { name: "Save Preset" })).not.toBeInTheDocument();
    expect(screen.getByText("House Hero")).toBeInTheDocument();
    const storedPresets = loadCustomPresets();
    expect(storedPresets).toHaveLength(1);
    expect(storedPresets[0]?.name).toBe("House Hero");
    expect(storedPresets[0]?.config.fontFamily).toBe("Montserrat");

    // Delete the custom preset from the Presets tab.
    const customPresetCard = screen.getByText("House Hero").closest("article")!;
    fireEvent.click(within(customPresetCard).getByRole("button", { name: "Delete preset House Hero" }));
    expect(screen.queryByText("House Hero")).not.toBeInTheDocument();
    expect(loadCustomPresets()).toHaveLength(0);

    // Save Project -> saved state; Apply Changes -> applied registry state.
    fireEvent.click(screen.getByRole("button", { name: "Save Project" }));
    expect(screen.getByText("Saved · Saved")).toBeInTheDocument();
    const saved = loadProject(project.id)!;
    expect(saved.savedAt).not.toBeNull();
    expect(projectSaveState(saved)).toBe("saved");
    expect(projectAppliedState(saved)).toBe("never");

    fireEvent.click(screen.getByRole("button", { name: "Apply Changes" }));
    expect(screen.getByText("Applied · Applied")).toBeInTheDocument();
    const applied = loadProject(project.id)!;
    expect(projectAppliedState(applied)).toBe("applied");
    expect(getAppliedSnapshot(project.id)?.sectionType).toBe("main_banner");

    // Switching to a sample section / slider section type updates the preview component kind.
    fireEvent.change(screen.getByLabelText("Section type"), { target: { value: "main_card_slider" } });
    expect(container.querySelector(".fs-preview")).toHaveAttribute("data-preview-kind", "slider");
    expect(container.querySelector(".fs-ott-slider")).not.toBeNull();
    expect(container.querySelector(".main-card-slider")).toBeNull();
    expect(loadProject(project.id)?.sectionType).toBe("main_card_slider");

    // Changing the target page persists the page target and keeps the sample section available.
    fireEvent.change(screen.getByLabelText("Page"), { target: { value: "movies" } });
    expect(loadProject(project.id)?.targetPageSlug).toBe("movies");
  }, 30000);

  it("renders the client-style card rail for Main Card Slider and keeps preview between layers and wizard", async () => {
    installFetchMock({ sections: [] });
    setEditorSession();
    const project = createProjectRecord({
      name: "Rail Preview",
      sectionType: "main_card_slider",
      targetPageSlug: "home",
    });
    nav.params = { projectId: project.id };

    const { container } = render(
      <AdminProviders>
        <FontStudioEditorPage />
      </AdminProviders>,
    );

    expect(await screen.findByDisplayValue("Rail Preview")).toBeInTheDocument();
    const preview = container.querySelector(".fs-preview") as HTMLElement;
    expect(preview).toHaveAttribute("data-preview-kind", "slider");
    const rail = preview.querySelector("[data-fs-slider-rail]") as HTMLElement;
    expect(rail).not.toBeNull();
    expect(rail.querySelector(".fs-ott-slider-title")?.textContent).toBe("Main Card Slider");
    expect(rail.querySelector(".fs-ott-slider-sub")).toBeNull();
    const cards = within(rail).getAllByRole("listitem");
    expect(cards).toHaveLength(6);
    expect(cards[0]).toHaveTextContent("Orbit Zero");
    expect(cards[0]?.querySelector(".fs-ott-slider-card-title")?.textContent).toBe("Orbit Zero");
    expect(cards[0]?.querySelector(".fs-ott-slider-card-meta")?.textContent).toBe("movie · pg-13");
    expect(cards[1]?.querySelector(".fs-ott-slider-card-meta")?.textContent).toBe("series · tv-ma");
    expect(rail.querySelector('[data-fs-layer="sectionTitle"]')).not.toBeNull();
    expect(rail.querySelector('[data-fs-layer="cardTitle"]')).not.toBeNull();
    expect(rail.querySelector('[data-fs-layer="cardMeta"]')).not.toBeNull();
    // No hero-style active-slide stage, navigation, pills or CTAs.
    expect(preview.querySelector(".main-card-slider, .main-hero-banner")).toBeNull();
    expect(within(preview).queryByRole("button")).toBeNull();
    expect(within(preview).queryByRole("link")).toBeNull();

    // Three-pane workspace: Layers/Font cards left, preview center, wizard right.
    const workspace = container.querySelector(".fs-editor-workspace") as HTMLElement;
    expect(workspace).not.toBeNull();
    const left = workspace.querySelector(".fs-editor-left") as HTMLElement;
    const center = workspace.querySelector(".fs-editor-center") as HTMLElement;
    const right = workspace.querySelector(".fs-editor-right") as HTMLElement;
    expect(left).not.toBeNull();
    expect(center).not.toBeNull();
    expect(right).not.toBeNull();
    expect(center.querySelector(".fs-preview-card")).not.toBeNull();
    expect(within(left).getByRole("list", { name: "Layer order" })).toBeInTheDocument();
    expect(within(left).getByRole("list", { name: "Font preview cards" })).toBeInTheDocument();
    expect(within(right).getByRole("tablist", { name: "Typography editing wizard" })).toBeInTheDocument();
    expect(container.querySelector(".fs-editor-footer")).not.toBeNull();
  }, 30000);

  it("lists only page-available section types and switches widget when a page change removes the current one", async () => {
    installFetchMock({ sections: [] });
    setEditorSession();
    const project = createProjectRecord({
      name: "Page Filtered",
      sectionType: "main_card_slider",
      targetPageSlug: "home",
    });
    nav.params = { projectId: project.id };

    render(
      <AdminProviders>
        <FontStudioEditorPage />
      </AdminProviders>,
    );

    expect(await screen.findByDisplayValue("Page Filtered")).toBeInTheDocument();
    let options = Array.from((screen.getByLabelText("Section type") as HTMLSelectElement).options).map(
      (option) => option.value,
    );
    expect(options).toContain("main_card_slider");
    expect(options).toContain("continue_watching");
    expect(options).not.toContain("tvshow_season");
    expect(options).not.toContain("live_tv_guide");

    fireEvent.change(screen.getByLabelText("Page"), { target: { value: "live-tv" } });
    expect(loadProject(project.id)?.targetPageSlug).toBe("live-tv");
    expect(loadProject(project.id)?.sectionType).toBe("live_tv_guide");
    const liveSelect = screen.getByLabelText("Section type") as HTMLSelectElement;
    expect(liveSelect.value).toBe("live_tv_guide");
    options = Array.from(liveSelect.options).map((option) => option.value);
    expect(options).toContain("live_tv_guide");
    expect(options).not.toContain("main_card_slider");
    expect(options).not.toContain("continue_watching");
    expect(screen.getByText(/Main Card Slider is not available on Live TV/)).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Sample section · Live TV Guide/ })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Page"), { target: { value: "tv-shows" } });
    // Live TV Guide is not available on TV Shows, so the starter widget takes over.
    expect(loadProject(project.id)?.sectionType).toBe("vertical_thumbnail_banner");
    options = Array.from((screen.getByLabelText("Section type") as HTMLSelectElement).options).map(
      (option) => option.value,
    );
    expect(options).toEqual(
      expect.arrayContaining(["vertical_thumbnail_banner", "tvshow_season", "tvshow_tab", "continue_watching"]),
    );
    expect(options).not.toContain("live_tv_guide");
  }, 30000);

  it("persists draft edits and supports keyboard undo / redo / save shortcuts", async () => {
    installFetchMock();
    setEditorSession();
    const project = createProjectRecord({ name: "Shortcut Project", sectionType: "collection_rail" });
    nav.params = { projectId: project.id };
    render(
      <AdminProviders>
        <FontStudioEditorPage />
      </AdminProviders>,
    );

    // Blocks preview for non-hero section types.
    expect(await screen.findByText("All layers on dark canvas")).toBeInTheDocument();
    expect(document.querySelector(".fs-ott-blocks")).not.toBeNull();
    expect(document.querySelector(".fs-preview")).toHaveAttribute("data-preview-kind", "blocks");

    const sizeInput = screen.getByLabelText("Font size") as HTMLInputElement;
    fireEvent.change(sizeInput, { target: { value: "42" } });
    expect(loadProject(project.id)?.layers.find((layer) => layer.id === "sectionTitle")?.config.fontSize).toBe(42);

    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect((screen.getByLabelText("Font size") as HTMLInputElement).value).toBe("34");
    fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true });
    expect((screen.getByLabelText("Font size") as HTMLInputElement).value).toBe("42");

    fireEvent.keyDown(window, { key: "s", ctrlKey: true });
    expect(loadProject(project.id)?.savedAt).not.toBeNull();
    expect(projectSaveState(loadProject(project.id)!)).toBe("saved");
    expect(screen.getByText("Saved · Saved")).toBeInTheDocument();
  });
});
