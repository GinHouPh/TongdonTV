import "@testing-library/jest-dom/vitest";
import { render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AdminBrandMark } from "@/components/admin-icons";

const ADMIN_DIR = path.resolve(import.meta.dirname, "..");

describe("TASK-051 CR-014 Admin Console agapeinfosys Editorial Crimson Dark Design Schema", () => {
  it("binds globals.css to @tongdontv/design-tokens CR-014 Editorial Crimson Dark tokens with sharp 0px architecture and fixed pill dock", () => {
    const css = fs.readFileSync(path.join(ADMIN_DIR, "src/app/globals.css"), "utf8");

    expect(css).toContain("--color-ink");
    expect(css).toContain("--color-surface");
    expect(css).toContain("--color-box");
    expect(css).toContain("--color-line");
    expect(css).toContain("--color-muted");
    expect(css).toContain("--color-body");
    expect(css).toContain("--color-headline");
    expect(css).toContain("--color-accent");
    expect(css).toContain("#d90429");
    expect(css).toContain("--font-display");
    expect(css).toContain("'Akshar'");
    expect(css).toContain("--font-body");
    expect(css).toContain("'Roboto'");
    expect(css).toContain("prefers-reduced-motion");

    // Ensures rounded 20px sidebar layout restored alongside sharp 0px content primitives and 9999px pill Dock
    expect(css).toMatch(/\.admin-sidebar\s*\{[\s\S]*?border-radius:\s*var\(--radius-largecards,\s*20px\)/);
    expect(css).toMatch(/border-radius:\s*var\(--radius-cards,\s*0px\)/);
    expect(css).toMatch(/\.admin-dock\s*\{[\s\S]*?border-radius:\s*var\(--radius-pills,\s*9999px\)/);

    // Removes old Midnight Cockpit (#040506 / #ff6363) and pre-CR-010 navy/teal overrides
    expect(css).not.toMatch(/#040506|#ff6363|--color-void-black|--color-coral-pulse|#0a0e16|#63d3c1|#f5c518/i);
  });

  it("renders AdminBrandMark with sharp Editorial Crimson (#d90429) accent", () => {
    const { container } = render(<AdminBrandMark />);
    const html = container.innerHTML;
    expect(html.toLowerCase()).toContain("#d90429");
    expect(html.toLowerCase()).not.toContain("#ff6363");
    expect(html.toLowerCase()).not.toContain("#63d3c1");
  });
});
