import "@testing-library/jest-dom/vitest";
import { render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AdminBrandMark } from "@/components/admin-icons";

const ADMIN_DIR = path.resolve(import.meta.dirname, "..");

describe("TASK-045 CR-011 Admin Console CR-010 Midnight Cockpit Design Schema", () => {
  it("binds globals.css to @tongdontv/design-tokens CR-010 Midnight Cockpit / Coral Pulse tokens without legacy navy/teal/gold overrides", () => {
    const css = fs.readFileSync(path.join(ADMIN_DIR, "src/app/globals.css"), "utf8");

    expect(css).toContain("--color-void-black");
    expect(css).toContain("--color-ink");
    expect(css).toContain("--color-obsidian");
    expect(css).toContain("--color-graphite");
    expect(css).toContain("--color-edge-border");
    expect(css).toContain("--color-mist");
    expect(css).toContain("--color-iron");
    expect(css).toContain("--color-coral-pulse");
    expect(css).toContain("--color-ash");
    expect(css).toContain("--shadow-subtle-3");
    expect(css).toContain("--shadow-subtle-2");
    expect(css).toContain("blur(48px)");
    expect(css).toContain("--font-inter");
    expect(css).toContain("--font-geistmono");
    expect(css).toContain("prefers-reduced-motion");

    expect(css).not.toMatch(/#0a0e16|#131a26|#192233|#63d3c1|#f5c518|99,\s*211,\s*193/i);
  });

  it("renders AdminBrandMark with rationed Coral Pulse (#ff6363) accent instead of legacy teal/gold gradient", () => {
    const { container } = render(<AdminBrandMark />);
    const html = container.innerHTML;
    expect(html.toLowerCase()).toContain("#ff6363");
    expect(html.toLowerCase()).not.toContain("#63d3c1");
    expect(html.toLowerCase()).not.toContain("#f5c518");
  });
});
