import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(process.cwd(), "src/app/globals.css"), "utf8");

function block(selector: string, source = css): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "s"));
  return match?.[1] ?? "";
}

describe("CR-045 Admin spacing scale and layout polish", () => {
  it("defines the 4px-based spacing tokens", () => {
    expect(css).toContain("--space-1: 4px");
    expect(css).toContain("--space-2: 8px");
    expect(css).toContain("--space-3: 12px");
    expect(css).toContain("--space-4: 16px");
    expect(css).toContain("--space-5: 20px");
    expect(css).toContain("--space-6: 24px");
    expect(css).toContain("--touch-min: 36px");
  });

  it("gives the main canvas comfortable page padding and dock clearance", () => {
    expect(css).toContain("--page-pad: 16px 20px 28px");
    expect(css).toContain("--dock-clearance: 88px");
    expect(css).toMatch(/\.admin-main\s*\{[^}]*padding:\s*var\(--page-pad\)/s);
    expect(block(".admin-right-pane")).toContain("gap: var(--space-3)");
    expect(block(".admin-right-pane")).toContain("padding-bottom: var(--dock-clearance)");
  });

  it("lets header and toolbar wrap instead of clipping content", () => {
    expect(block(".admin-header")).toContain("flex-wrap: wrap");
    expect(block(".admin-breadcrumbs")).not.toContain("white-space: nowrap");
    expect(block(".admin-studio-toolbar")).toContain("flex-wrap: wrap");
    expect(block(".admin-studio-toolbar")).not.toContain("overflow-x: auto");
  });

  it("keeps wide tables inside a horizontally scrollable wrapper", () => {
    expect(block(".admin-table-scroll")).toContain("overflow-x: auto");
    expect(block(".admin-table-scroll")).toContain("max-width: 100%");
    expect(css).toContain(".admin-table-scroll .admin-table-clean");
    expect(css).toContain("min-width: 560px");
  });

  it("uses token gaps for KPI and form grids instead of off-scale values", () => {
    expect(block(".admin-kpi-grid")).toContain("gap: var(--space-3)");
    expect(block(".admin-form-grid-2")).toContain("gap: var(--space-3)");
    expect(block(".admin-dashboard-hero-grid")).toContain("gap: var(--space-3)");
    expect(block(".admin-stack-lg")).toContain("gap: var(--space-4)");
    expect(block(".admin-stack-md")).toContain("gap: var(--space-3)");
    expect(block(".admin-stack-sm")).toContain("gap: var(--space-2)");
  });

  it("stacks grids and compresses spacing at tablet and phone widths", () => {
    const tablet = css.slice(css.indexOf("@media (max-width: 1080px)"));
    expect(tablet).toContain("padding: var(--space-2)");
    expect(tablet).toContain(".admin-header-actions");
    expect(css).toContain("@media (max-width: 640px)");
    const phone = css.slice(css.indexOf("@media (max-width: 640px)"));
    expect(phone).toContain(".admin-kpi-grid");
    expect(phone).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(phone).toContain(".admin-main");
  });
});
