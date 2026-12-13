import { readFileSync } from "node:fs";
import path from "node:path";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProviders } from "@/components/admin-providers";
import { AdminShell } from "@/components/admin-shell";
import { useAdminSessionStore } from "@/stores/admin-session-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

function signInSuperAdmin() {
  useAdminSessionStore.getState().setSession({
    user: { id: "sa-1", email: "admin@tongdontv.local", status: "active" },
    accessToken: "sa-jwt",
    refreshToken: "sa-rt",
    roles: ["super_admin", "content_editor", "reviewer_publisher"],
    mfaVerified: true,
  });
}

describe("TASK-042 CR-009 Admin 3-Level Workspace Shell (Dock, Sidebar, Sub-Sidebar, Header)", () => {
  it("renders Dock (L1 icon-only inactive / icon+label active), collapsible Logo-toggle Sidebar (L2), closable Sub-Sidebar (L3), Header after Sidebar, and 0 axe violations", async () => {
    signInSuperAdmin();

    const { container } = render(
      <AdminProviders>
        <AdminShell title="Admin Dashboard">
          <div id="overview">Overview Content</div>
        </AdminShell>
      </AdminProviders>,
    );

    // 1. Dock (Level 1) at bottom: Dashboard active with label, Content Studio icon-only
    const dock = screen.getByRole("navigation", { name: "Level 1 modules dock" });
    const activeDockItem = within(dock).getByRole("button", { name: "Dashboard" });
    expect(activeDockItem).toHaveAttribute("aria-pressed", "true");
    expect(within(activeDockItem).getByText("Dashboard")).toBeInTheDocument();

    const inactiveContentDock = within(dock).getByRole("button", { name: "Content Studio" });
    expect(inactiveContentDock).toHaveAttribute("aria-pressed", "false");
    expect(inactiveContentDock).toHaveAttribute("data-show-label", "false");

    // 2. Sidebar (Level 2) with Logo acting as collapse toggle button
    const sidebar = screen.getByRole("complementary", { name: "Level 2 module sidebar" });
    const logoToggle = within(sidebar).getByRole("button", { name: /Collapse sidebar/i });
    expect(logoToggle).toHaveAttribute("aria-expanded", "true");
    expect(within(logoToggle).getByText("TongdonTV")).toBeInTheDocument();

    expect(within(sidebar).getByRole("link", { name: "Dashboard" })).toBeInTheDocument();

    // Collapse Sidebar via Logo button -> icon-only (brand name hidden)
    fireEvent.click(logoToggle);
    const collapsedLogo = within(sidebar).getByRole("button", { name: /Expand sidebar/i });
    expect(collapsedLogo).toHaveAttribute("aria-expanded", "false");
    expect(within(collapsedLogo).queryByText("TongdonTV")).not.toBeInTheDocument();

    // Switch Dock Level 1 -> Content Studio updates Sidebar Level 2 items
    fireEvent.click(inactiveContentDock);
    expect(within(dock).getByRole("button", { name: "Content Studio" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(sidebar).getByRole("link", { name: "Content Studio" })).toBeInTheDocument();

    // 3. Sub-Sidebar (Level 3) sits directly alongside Main Sidebar (same outer grid, before Header's right pane)
    const header = screen.getByRole("banner");
    const subSidebar = screen.getByRole("complementary", { name: "Level 3 sub-sidebar" });
    expect(subSidebar.parentElement).toBe(sidebar.parentElement);
    expect(header.parentElement?.contains(subSidebar)).toBe(false);
    expect(within(subSidebar).getByText(/Content Library/i)).toBeInTheDocument();
    fireEvent.click(within(subSidebar).getByRole("button", { name: "Close sub-sidebar" }));
    expect(
      screen.queryByRole("complementary", { name: "Level 3 sub-sidebar" }),
    ).not.toBeInTheDocument();

    // Header starts strictly after Sidebar + Sub-Sidebar inside right workspace column
    expect(sidebar.contains(header)).toBe(false);
    expect(within(header).getByRole("navigation", { name: "Breadcrumb" })).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Notifications" })).toBeInTheDocument();
    expect(within(header).getByText("admin@tongdontv.local")).toBeInTheDocument();

    // Reopen Sub-Sidebar from Header action button
    fireEvent.click(within(header).getByRole("button", { name: "Show sub-sidebar" }));
    expect(
      screen.getByRole("complementary", { name: "Level 3 sub-sidebar" }),
    ).toBeInTheDocument();

    const a11y = await axe.run(container);
    expect(a11y.violations).toEqual([]);
  });

  it("CR-013: unlocks AdminShell without MFA, merges Sidebar/Sub-Sidebar seam, centers Dock on screen, and defines smooth reduced-motion-safe animations", () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "admin-nomfa", email: "admin@tongdontv.local", status: "active" },
      accessToken: "jwt-password-only",
      refreshToken: "rt-password-only",
      roles: ["super_admin"],
      mfaVerified: false,
    });

    render(
      <AdminProviders>
        <AdminShell title="Content Studio" requiredRoles={["content_editor", "super_admin"]}>
          <div data-testid="unlocked-content">Content body</div>
        </AdminShell>
      </AdminProviders>,
    );

    expect(screen.getByTestId("unlocked-content")).toBeInTheDocument();
    expect(screen.queryByText(/MFA-verified administrator session required/i)).not.toBeInTheDocument();

    const css = readFileSync(path.resolve(process.cwd(), "src/app/globals.css"), "utf8");
    // 1. Unified Sidebar + Sub-Sidebar (zero separation gap & flush adjoining corners)
    expect(css).toContain("column-gap: 0");
    expect(css).toMatch(/\[data-subsidebar-open="true"\]\s+\.admin-sidebar/);
    expect(css).toMatch(/border-top-right-radius:\s*0/);
    expect(css).toMatch(/border-top-left-radius:\s*0/);
    // 2. Always viewport-centered Dock regardless of sidebar state
    expect(css).toMatch(/\.admin-dock\s*\{[\s\S]*?position:\s*fixed[\s\S]*?left:\s*50%[\s\S]*?transform:\s*translateX\(-50%\)/);
    // 3. Smooth state-change animations + prefers-reduced-motion compliance
    expect(css).toContain("--ease-cockpit:");
    expect(css).toContain("@keyframes adminSubSidebarIn");
    expect(css).toContain("@keyframes adminDockLabelIn");
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*animation:\s*none/);
  });
});
