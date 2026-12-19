import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/components/providers";
import BrowsePage from "@/app/browse/page";
import { useSessionStore } from "@/stores/session-store";

const FRONTEND_DIR = path.resolve(import.meta.dirname, "..");

afterEach(() => {
  cleanup();
  useSessionStore.getState().clearSession();
  document.documentElement.removeAttribute("data-studio-mode");
  document.documentElement.removeAttribute("style");
  if (typeof window.localStorage?.clear === "function") {
    window.localStorage.clear();
  }
  vi.restoreAllMocks();
});

describe("TASK-081 CR-023 Consumer Web Crimson-Obsidian Studio Schema", () => {
  it("binds globals.css to Crimson-Obsidian Studio tokens and removes legacy --night/#7b6bff", () => {
    const css = fs.readFileSync(path.join(FRONTEND_DIR, "src/app/globals.css"), "utf8");

    expect(css).toContain("--studio-canvas");
    expect(css).toContain("--studio-surface");
    expect(css).toContain("--studio-glass-bg");
    expect(css).toContain("--theme-accent");
    expect(css).toContain("#060608");
    expect(css).toContain("#e11d48");
    expect(css).toContain("'Plus Jakarta Sans'");
    expect(css).toContain("'JetBrains Mono'");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toContain('html[data-studio-mode="light"]');
    expect(css).not.toMatch(/--night\b|#0b0e14|#7b6bff/i);
  });

  it("initializes studio theme, exposes 15-swatch picker in ConsumerNav, and renders CoverCard view modes in Browse", async () => {
    useSessionStore.getState().setSession({
      user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
      accessToken: "jwt-1",
      refreshToken: "rt-1",
    });
    useSessionStore.getState().setActiveProfileId("p-1");

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            hero: { titleId: "t-1", slug: "stellar-drift", title: "Stellar Drift", maturityRating: "pg13" },
            rails: [
              {
                id: "rail-1",
                title: "Featured Premieres",
                items: [
                  {
                    id: "11111111-1111-4111-8111-111111111111",
                    slug: "stellar-drift",
                    type: "movie",
                    title: "Stellar Drift",
                    synopsis: "Deep-space salvage",
                    maturityRating: "pg13",
                    genres: ["Sci-Fi"],
                  },
                ],
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "11111111-1111-4111-8111-111111111111",
                slug: "stellar-drift",
                type: "movie",
                title: "Stellar Drift",
                synopsis: "Deep-space salvage",
                maturityRating: "pg13",
                genres: ["Sci-Fi"],
              },
            ],
            pagination: { total: 1, page: 1, limit: 20, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: [] }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const { container } = render(
      <Providers>
        <BrowsePage />
      </Providers>,
    );

    expect(await screen.findByRole("heading", { name: "Featured Premieres" })).toBeInTheDocument();

    // Live 15-swatch picker in ConsumerNav
    const swatchBtn = screen.getByRole("button", { name: "Theme swatches" });
    fireEvent.click(swatchBtn);
    const picker = screen.getByRole("region", { name: "Studio theme selector" });
    expect(within(picker).getAllByRole("button")).toHaveLength(16); // 15 swatches + Close
    fireEvent.click(within(picker).getByRole("button", { name: "Midnight Ocean" }));
    expect(document.documentElement.style.getPropertyValue("--theme-accent")).toBe("#3b82f6");

    // ViewModeToggle switching Thumbnail (portrait) <-> Square Grid (landscape) <-> List
    const tablist = screen.getByRole("tablist", { name: "View mode" });
    const grids = screen.getAllByTestId("browse-cover-grid");
    expect(grids[0]).toHaveClass("studio-grid-portrait");

    fireEvent.click(within(tablist).getByRole("tab", { name: "Square Grid" }));
    expect(screen.getAllByTestId("browse-cover-grid")[0]).toHaveClass("studio-grid-landscape");

    fireEvent.click(within(tablist).getByRole("tab", { name: "List" }));
    expect(screen.queryByTestId("browse-cover-grid")).not.toBeInTheDocument();

    // CR-025: Pure Contrast white swatch activates Light mode cleanly and preserves any swatch choice
    fireEvent.click(screen.getByRole("button", { name: "Theme swatches" }));
    fireEvent.click(within(screen.getByRole("region", { name: "Studio theme selector" })).getByRole("button", { name: "Pure Contrast" }));
    expect(document.documentElement.getAttribute("data-studio-mode")).toBe("light");
    expect(document.documentElement.style.getPropertyValue("--theme-accent")).toBe("#0f172a");

    fireEvent.click(screen.getByRole("button", { name: "Theme swatches" }));
    fireEvent.click(within(screen.getByRole("region", { name: "Studio theme selector" })).getByRole("button", { name: "Emerald Spotlight" }));
    expect(document.documentElement.getAttribute("data-studio-mode")).toBe("light");
    expect(document.documentElement.style.getPropertyValue("--theme-accent")).toBe("#047857");

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
