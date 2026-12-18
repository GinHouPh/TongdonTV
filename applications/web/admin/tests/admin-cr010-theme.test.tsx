import "@testing-library/jest-dom/vitest";
import { render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AdminBrandMark } from "@/components/admin-icons";

const ADMIN_DIR = path.resolve(import.meta.dirname, "..");

describe("TASK-080 CR-023 Admin Console Crimson-Obsidian Studio Design Schema", () => {
  it("binds globals.css to @tongdontv/design-tokens CR-023 Crimson-Obsidian Studio tokens", () => {
    const css = fs.readFileSync(path.join(ADMIN_DIR, "src/app/globals.css"), "utf8");

    expect(css).toContain("--studio-canvas");
    expect(css).toContain("--studio-surface");
    expect(css).toContain("--studio-glass-bg");
    expect(css).toContain("--theme-accent");
    expect(css).toContain("#060608");
    expect(css).toContain("#e11d48");
    expect(css).toContain("'Plus Jakarta Sans'");
    expect(css).toContain("'JetBrains Mono'");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toContain("radial-gradient");

    // Preserves 3-level Sidebar/Sub-Sidebar/Dock structure with rounded studio glass surfaces
    expect(css).toMatch(/\.admin-sidebar\s*\{[\s\S]*?border-radius:/);
    expect(css).toMatch(/\.admin-dock\s*\{[\s\S]*?border-radius:\s*var\(--studio-radius-pill,\s*9999px\)/);

    // Removes prior CR-014 hardcoded hex/font tokens
    expect(css).not.toMatch(/#d90429|#0c0c0c|#141414|'Akshar'|'Roboto'/i);
  });

  it("renders AdminBrandMark with dynamic Crimson-Obsidian studio accent", () => {
    const { container } = render(<AdminBrandMark />);
    const html = container.innerHTML.toLowerCase();
    expect(html).toContain("#e11d48");
    expect(html).not.toContain("#d90429");
  });
});
