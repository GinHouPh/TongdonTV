import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/content",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import ContentStudioPage from "@/app/content/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

describe("TASK-080 Admin Crimson-Obsidian Shell Swatches & Content CoverCard Views", () => {
  it("exposes live 15-swatch ThemeSwatchPicker in Header and CoverCard view modes in Content Studio", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: "editor-jwt",
      refreshToken: "rt-1",
      roles: ["content_editor", "reviewer_publisher", "super_admin"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            {
              id: "11111111-1111-4111-8111-111111111111",
              slug: "orbit-zero",
              type: "movie",
              title: "Orbit Zero",
              synopsis: "Deep-space salvage thriller",
              maturityRating: "pg13",
              genres: ["Sci-Fi"],
              editorialStatus: "published",
              version: 2,
            },
          ],
          pagination: { total: 1, page: 1, limit: 50, pages: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const { container } = render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    await screen.findByTestId("content-catalog-table");

    // 1. Header exposes Theme Swatches popover button -> switches CSS variables live
    const themeBtn = screen.getByRole("button", { name: "Theme swatches" });
    fireEvent.click(themeBtn);
    const popover = screen.getByRole("region", { name: "Studio theme selector" });
    expect(within(popover).getAllByRole("button")).toHaveLength(16); // 15 swatches + close
    fireEvent.click(within(popover).getByRole("button", { name: "Emerald Spotlight" }));
    expect(document.documentElement.style.getPropertyValue("--theme-accent")).toBe("#10b981");

    // 2. Content Studio switches from List DataTable -> Portrait Thumbnail -> Square Grid CoverCards
    const tablist = screen.getByRole("tablist", { name: "View mode" });
    fireEvent.click(within(tablist).getByRole("tab", { name: "Thumbnail" }));
    expect(screen.queryByTestId("content-catalog-table")).not.toBeInTheDocument();
    expect(screen.getByTestId("content-cover-grid")).toHaveClass("studio-grid-portrait");
    expect(screen.getByText("Orbit Zero")).toBeInTheDocument();

    fireEvent.click(within(tablist).getByRole("tab", { name: "Square Grid" }));
    expect(screen.getByTestId("content-cover-grid")).toHaveClass("studio-grid-landscape");

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
