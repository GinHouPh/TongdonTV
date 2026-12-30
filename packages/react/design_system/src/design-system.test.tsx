import fs from "node:fs";
import path from "node:path";
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyStudioSwatch,
  BadgeTag,
  Button,
  Card,
  CircularIconContainer,
  COVER_PALETTES,
  CoverCard,
  DataTable,
  FooterMetaStrip,
  hashPaletteForId,
  initStudioTheme,
  Input,
  MediaRail,
  Modal,
  Skeleton,
  THEME_SWATCHES,
  ThemeSwatchPicker,
  TitleCard,
  Toast,
  ViewModeToggle,
} from "./index.js";

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-studio-mode");
  document.documentElement.removeAttribute("style");
  if (typeof window.localStorage?.clear === "function") {
    window.localStorage.clear();
  }
});

describe("@tongdontv/react-design-system CR-023 Crimson-Obsidian Studio & WCAG 2.2 AA", () => {
  it("renders primitives, CoverCard, ViewModeToggle, ThemeSwatchPicker and passes axe-core with zero violations", async () => {
    const onClose = vi.fn();
    const onSelect = vi.fn();
    const onModeChange = vi.fn();
    const onSwatchChange = vi.fn();
    const { container } = render(
      <main className="studio-backdrop">
        <h1>UI Primitives</h1>
        <Card title="Sample Key Card" variant="key">
          <CircularIconContainer label="Command">
            <span aria-hidden="true">K</span>
          </CircularIconContainer>
          <BadgeTag>Beta</BadgeTag>
          <Input label="Email" name="email" error="Invalid email" defaultValue="bad" />
          <Button variant="primary" hint="Proceed to next step" onClick={onSelect}>
            Continue
          </Button>
          <Button variant="secondary" onClick={onSelect}>
            Secondary
          </Button>
          <Skeleton height={24} label="Loading row" />
          <Toast tone="success" message="Saved profile" />
        </Card>
        <Card title="Sample Edge Card" variant="edge">
          <ViewModeToggle value="thumbnail" onChange={onModeChange} />
          <ThemeSwatchPicker onChange={onSwatchChange} />
          <FooterMetaStrip items={["v1.0.0", "Crimson-Obsidian Studio", "MIT"]} />
        </Card>
        <div className="studio-grid-portrait">
          <CoverCard
            seed="orbit-zero"
            orientation="portrait"
            title="Orbit Zero"
            subtitle="Sci-Fi Feature"
            caption="4K UHD"
            watermark="#1"
            onClickTitle={onSelect}
            actions={<Button variant="secondary">Watch</Button>}
          />
          <CoverCard
            seed="solar-forge"
            orientation="landscape"
            title="Solar Forge"
            imageUrl="/poster.jpg"
          />
        </div>
        <DataTable
          caption="Devices"
          columns={[
            { key: "name", header: "Name" },
            { key: "platform", header: "Platform" },
          ]}
          rows={[{ id: "1", name: "Chrome", platform: "web" }]}
          getRowKey={(r) => r.id}
        />
        <MediaRail
          title="Featured"
          state="populated"
          items={[
            {
              id: "t-1",
              slug: "night-sky",
              type: "movie" as const,
              title: "Night Sky",
              maturityRating: "PG-13",
              synopsis: "Space drama",
            },
          ]}
          renderItem={(item) => (
            <TitleCard key={item.id} title={item} availability="available" onSelect={onSelect} />
          )}
        />
        <Modal open={true} title="Confirm Action" onClose={onClose}>
          <p>Modal content</p>
        </Modal>
      </main>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email");
    expect(screen.getByRole("dialog", { name: "Confirm Action" })).toBeInTheDocument();
    expect(screen.getByText("Beta")).toHaveClass("td-badge");
    expect(screen.getByText("Crimson-Obsidian Studio")).toBeInTheDocument();
    expect(screen.getByText("Orbit Zero")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Square Grid" }));
    expect(onModeChange).toHaveBeenCalledWith("grid");

    expect(THEME_SWATCHES).toHaveLength(15);
    expect(COVER_PALETTES).toHaveLength(8);
    expect(hashPaletteForId("orbit-zero")).toMatch(/^linear-gradient/);

    fireEvent.click(screen.getByRole("button", { name: "Midnight Ocean" }));
    expect(onSwatchChange).toHaveBeenCalledWith(expect.objectContaining({ id: "midnight-ocean" }));
    expect(document.documentElement.style.getPropertyValue("--theme-accent")).toBe("#3b82f6");
    expect(initStudioTheme().id).toBe("midnight-ocean");

    let applied!: ReturnType<typeof applyStudioSwatch>;
    act(() => {
      applied = applyStudioSwatch("royal-amethyst");
    });
    expect(applied.accent).toBe("#9333ea");
    expect(screen.getByRole("button", { name: "Royal Amethyst" })).toHaveAttribute("aria-pressed", "true");

    const css = fs.readFileSync(path.resolve(import.meta.dirname, "styles.css"), "utf8");
    expect(css).toContain("#e11d48");
    expect(css).toContain(".studio-backdrop");
    expect(css).toContain(".studio-cover-card");
    expect(css).toContain(".accent-btn");
    expect(css).toContain(".studio-grid-portrait");
    expect(css).toContain(".studio-grid-landscape");
    expect(css).toMatch(/\.td-btn\s*\{[\s\S]*?min-height:\s*36px/);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("supports Dark/Light appearance toggle independently from all 15 color swatches (including black/white) and 0 axe-core violations", async () => {
    const { container } = render(
      <main className="studio-backdrop">
        <Card title="Appearance">
          <ThemeSwatchPicker />
          <Button variant="primary">Apply Action</Button>
        </Card>
      </main>,
    );

    const modeTabs = screen.getByRole("tablist", { name: "Appearance mode" });
    expect(modeTabs).toBeInTheDocument();

    // Clicking Pure Contrast (white) in Dark mode preserves Dark mode
    fireEvent.click(screen.getByRole("button", { name: "Pure Contrast" }));
    expect(document.documentElement.getAttribute("data-studio-mode")).toBe("dark");
    expect(document.documentElement.style.getPropertyValue("--theme-accent")).toBe("#f43f5e");

    // Explicit Light mode toggle switches to Light mode and applies Pure Contrast light accent
    fireEvent.click(screen.getByRole("tab", { name: "Light" }));
    expect(document.documentElement.getAttribute("data-studio-mode")).toBe("light");
    expect(document.documentElement.style.getPropertyValue("--theme-accent")).toBe("#0f172a");
    expect(document.documentElement.style.getPropertyValue("--on-theme-accent")).toBe("#ffffff");

    // Clicking Obsidian Noir (black) in Light mode preserves Light mode
    fireEvent.click(screen.getByRole("button", { name: "Obsidian Noir" }));
    expect(document.documentElement.getAttribute("data-studio-mode")).toBe("light");
    expect(document.documentElement.style.getPropertyValue("--theme-accent")).toBe("#18181b");

    // Switching any vibrant theme inside Light mode preserves Light mode
    fireEvent.click(screen.getByRole("button", { name: "Emerald Spotlight" }));
    expect(document.documentElement.getAttribute("data-studio-mode")).toBe("light");
    expect(document.documentElement.style.getPropertyValue("--theme-accent")).toBe("#047857");

    // Explicit Dark mode toggle restores Dark mode accent
    fireEvent.click(screen.getByRole("tab", { name: "Dark" }));
    expect(document.documentElement.getAttribute("data-studio-mode")).toBe("dark");
    expect(document.documentElement.style.getPropertyValue("--theme-accent")).toBe("#10b981");

    const css = fs.readFileSync(path.resolve(import.meta.dirname, "styles.css"), "utf8");
    expect(css).toContain('html[data-studio-mode="light"]');

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
