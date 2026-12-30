import { readFileSync } from "node:fs";
import path from "node:path";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

    // 2. Sidebar (Level 2) starts in Liquid Notch mode (collapsed) with Logo acting as expand/collapse toggle
    const sidebar = screen.getByRole("complementary", { name: "Level 2 module sidebar" });
    const expandLogo = within(sidebar).getByRole("button", { name: /Expand sidebar/i });
    expect(expandLogo).toHaveAttribute("aria-expanded", "false");
    expect(within(expandLogo).queryByText("TongdonTV")).not.toBeInTheDocument();

    expect(within(sidebar).getByRole("link", { name: "Dashboard" })).toBeInTheDocument();

    // Expand Sidebar via Logo button -> shows brand name ("TongdonTV"), then collapse back
    fireEvent.click(expandLogo);
    const expandedLogo = within(sidebar).getByRole("button", { name: /Collapse sidebar/i });
    expect(expandedLogo).toHaveAttribute("aria-expanded", "true");
    expect(within(expandedLogo).getByText("TongdonTV")).toBeInTheDocument();

    fireEvent.click(expandedLogo);
    expect(within(sidebar).getByRole("button", { name: /Expand sidebar/i })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    // Switch Dock Level 1 -> Content Studio updates Sidebar Level 2 items
    fireEvent.click(inactiveContentDock);
    expect(within(dock).getByRole("button", { name: "Content Studio" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // CR-032: the sidebar's Content Studio entry is now the Movies library.
    expect(within(sidebar).getByRole("link", { name: "Movies" })).toBeInTheDocument();

    // 3. Sub-Sidebar (Level 3) sits directly alongside Main Sidebar (same outer grid, before Header's right pane)
    const header = screen.getByRole("banner");
    const subSidebar = screen.getByRole("complementary", { name: "Level 3 sub-sidebar" });
    expect(subSidebar.parentElement).toBe(sidebar.parentElement);
    expect(header.parentElement?.contains(subSidebar)).toBe(false);
    // CR-032: per-media libraries replace the old Content Library & Filters entry.
    expect(within(subSidebar).getByText("Create Movie Draft")).toBeInTheDocument();
    expect(within(subSidebar).queryByText(/Content Library & Filters/i)).not.toBeInTheDocument();
    fireEvent.click(within(subSidebar).getByRole("button", { name: "Close sub-sidebar" }));
    expect(
      screen.queryByRole("complementary", { name: "Level 3 sub-sidebar" }),
    ).not.toBeInTheDocument();

    // Header starts strictly after Sidebar + Sub-Sidebar, carries inline H1 title & no Sub-Menu button,
    // and replaces Sign out text button with an icon-only button carrying a hover hint
    expect(sidebar.contains(header)).toBe(false);
    expect(within(header).getByRole("navigation", { name: "Breadcrumb" })).toBeInTheDocument();
    expect(within(header).getByRole("heading", { name: "Content Studio" })).toBeInTheDocument();
    expect(container.querySelector(".admin-page-heading")).toBeNull();
    expect(within(header).queryByRole("button", { name: /Sub-Menu|Show sub-sidebar/i })).toBeNull();
    expect(within(header).getByRole("button", { name: "Notifications" })).toBeInTheDocument();
    expect(within(header).getByText("admin@tongdontv.local")).toBeInTheDocument();
    const signOutBtn = within(header).getByRole("button", { name: "Sign out" });
    expect(signOutBtn.querySelector("svg")).not.toBeNull();
    expect(signOutBtn.textContent?.trim()).toBe("");
    expect(signOutBtn).toHaveAttribute("data-hint", "Sign out");

    // Reopen Sub-Sidebar by clicking a Level 2 link in Sidebar
    // CR-036: standalone Categories & Collections link removed — taxonomy
    // now lives per item on the content edit page.
    expect(within(sidebar).queryByRole("link", { name: "Categories & Collections" })).toBeNull();
    fireEvent.click(within(sidebar).getByRole("link", { name: "TV Shows" }));
    expect(
      screen.getByRole("complementary", { name: "Level 3 sub-sidebar" }),
    ).toBeInTheDocument();

    const a11y = await axe.run(container);
    expect(a11y.violations).toEqual([]);
  });

  it("CR-013 & CR-015: compacts collapsed sidebar (64px) and header (60px), restores rounded sidebar corners, zooms on hover instead of translating upward, and defines [data-hint] tooltips", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "admin-nomfa", email: "admin@tongdontv.local", status: "active" },
      accessToken: "jwt-password-only",
      refreshToken: "rt-password-only",
      roles: ["super_admin"],
      mfaVerified: false,
    });

    const { container } = render(
      <AdminProviders>
        <AdminShell title="Content Studio" requiredRoles={["content_editor", "super_admin"]}>
          <div data-testid="unlocked-content">Content body</div>
        </AdminShell>
      </AdminProviders>,
    );

    // Session restore runs on mount ("Restoring your session…"); wait for it
    // to settle before the unlocked content renders.
    await waitFor(() =>
      expect(screen.getByTestId("unlocked-content")).toBeInTheDocument(),
    );
    expect(screen.queryByText(/MFA-verified administrator session required/i)).not.toBeInTheDocument();
    expect(container.querySelector(".admin-page-heading")).toBeNull();

    const css = readFileSync(path.resolve(process.cwd(), "src/app/globals.css"), "utf8");
    // 1. Stacked Liquid Notch Sidebar + Sub-Sidebar on continuous pure-black left bezel
    expect(css).toContain("column-gap: 0");
    expect(css).toContain(".admin-workspace::before");
    expect(css).toMatch(/grid-template-rows:\s*1fr auto auto 1fr/);
    expect(css).toMatch(/\.admin-sidebar\s*\{[\s\S]*?border-radius:\s*0 26px 26px 0/);
    expect(css).toMatch(/\.admin-subsidebar\s*\{[\s\S]*?margin-top:\s*28px[\s\S]*?border-radius:\s*0 26px 26px 0/);
    expect(css).toContain(".admin-notch-float-label");
    // 2. 20% compacted collapsed sidebar (64px) & 20% compacted header (60px)
    expect(css).toMatch(/\[data-sidebar-collapsed="true"\]\s*\{\s*grid-template-columns:\s*64px/);
    expect(css).toMatch(/\.admin-header\s*\{[\s\S]*?min-height:\s*60px/);
    // 3. Always viewport-centered Dock with unclipped tooltips
    expect(css).toMatch(/\.admin-dock\s*\{[\s\S]*?position:\s*fixed[\s\S]*?left:\s*50%[\s\S]*?transform:\s*translateX\(-50%\)/);
    // 4. Zoom/enlarge hover micro-interactions instead of translateY(-2px), plus visual hover hints
    expect(css).toContain("transform: scale(");
    expect(css).not.toContain("translateY(-2px)");
    expect(css).toContain("[data-hint]");
    expect(css).toContain("[data-tooltip]");
    expect(css).toContain("--ease-cockpit:");
    expect(css).toContain("@keyframes adminSubSidebarIn");
    expect(css).toContain("@keyframes adminDockLabelIn");
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*animation:\s*none/);

    // 5. TASK-072 Global compact Admin UI scale: 13px root rem base, compact controls
    expect(css).toMatch(/html\s*\{[\s\S]*?font-size:\s*13px/);
    expect(css).toMatch(/\.admin-workspace\s+\.td-btn\s*\{[\s\S]*?min-height:\s*28px/);
    expect(css).toMatch(/\.admin-workspace\s+\.td-card\s*\{[\s\S]*?padding:\s*10px\s+12px/);
  });
});
