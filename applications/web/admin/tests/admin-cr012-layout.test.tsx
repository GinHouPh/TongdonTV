import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/content",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));


import ContentStudioPage from "@/app/content/page";
import AdminDashboardPage from "@/app/dashboard/page";
import { AdminProviders } from "@/components/admin-providers";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

describe("TASK-046 CR-012 StreamIt-Inspired Dashboard & Content Studio with CR-010 Primitives", () => {
  it("renders /dashboard with equal-height CR-010 KPI sparkline grid, breakdown donut, trend/bar charts, FooterMetaStrip, and 0 axe violations", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "sup-1", email: "super@tongdontv.local", status: "active" },
      accessToken: "super-jwt",
      refreshToken: "rt-1",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/admin/analytics/business")) {
        return new Response(
          JSON.stringify({
            range: "30d",
            revenueMinor: 36195,
            refundedMinor: 1200,
            refundCount: 1,
            transactionCount: 24,
            activeSubscriptions: 18,
            trialingSubscriptions: 4,
            canceledSubscriptions: 2,
            subscriptionsByPlan: [
              { planCode: "basic", planName: "Basic", count: 8 },
              { planCode: "premium", planName: "Premium Plan", count: 10 },
            ],
            revenueTrend: [
              { date: "2026-12-11", revenueMinor: 10500, transactions: 7 },
              { date: "2026-12-12", revenueMinor: 12200, transactions: 8 },
              { date: "2026-12-13", revenueMinor: 13495, transactions: 9 },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/admin/analytics/streaming")) {
        return new Response(
          JSON.stringify({
            range: "30d",
            activeSessions: 14,
            totalSessions: 120,
            completedWatches: 84,
            averagePositionSeconds: 910,
            sessionsByPlatform: { web: 70, mobile: 30, tv: 20 },
            topTitles: [{ titleId: "t-1", title: "Nebula Odyssey", sessions: 44 }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/admin/titles/summary")) {
        return new Response(JSON.stringify({ total: 25, byStatus: { published: 19, draft: 6 } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("/api/v1/admin/commerce/summary")) {
        return new Response(
          JSON.stringify({ activeSubscriptions: 18, totalTransactions: 24, totalRefunds: 1 }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/admin/jobs")) {
        return new Response(
          JSON.stringify({ data: [], pagination: { total: 3, page: 1, limit: 1, pages: 3 } }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/admin/audit-logs")) {
        return new Response(
          JSON.stringify({ data: [], pagination: { total: 11, page: 1, limit: 1, pages: 11 } }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ status: "ready", checks: { postgres: "up", redis: "up" } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const { container } = render(
      <AdminProviders>
        <AdminDashboardPage />
      </AdminProviders>,
    );

    const kpiGrid = await screen.findByTestId("dashboard-kpi-grid");
    expect(kpiGrid.querySelectorAll(".td-icon-circle").length).toBeGreaterThanOrEqual(6);
    expect(kpiGrid.querySelectorAll(".td-badge").length).toBeGreaterThanOrEqual(6);
    expect(within(kpiGrid).getAllByTestId("kpi-sparkline").length).toBeGreaterThanOrEqual(6);

    const breakdown = screen.getByTestId("dashboard-breakdown-card");
    expect(within(breakdown).getByText("Platform & Plan Breakdown")).toBeInTheDocument();
    expect(breakdown.querySelector("svg")).not.toBeNull();

    expect(screen.getByTestId("business-trend-chart")).toBeInTheDocument();
    expect(screen.getByTestId("streaming-bar-chart")).toBeInTheDocument();
    expect(container.querySelector(".td-meta-strip")).not.toBeNull();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders /content with StreamIt-inspired studio toolbar, structured media artwork rows, BadgeTag status, and 0 axe violations", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: "ed-jwt",
      refreshToken: "rt-1",
      roles: ["content_editor", "reviewer_publisher"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            {
              id: "11111111-1111-4111-8111-111111111111",
              slug: "midnight-signal",
              type: "series",
              title: "Midnight Signal",
              synopsis: "Noir sci-fi anthology",
              maturityRating: "tv14",
              genres: ["Sci-Fi", "Thriller"],
              editorialStatus: "published",
              version: 3,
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

    expect(await screen.findByText("Midnight Signal")).toBeInTheDocument();
    const toolbar = screen.getByTestId("content-toolbar");
    expect(toolbar).toBeInTheDocument();

    const catalog = screen.getByTestId("content-catalog-table");
    expect(catalog.querySelector(".admin-media-thumb")).not.toBeNull();
    expect(catalog.querySelector(".td-badge")).not.toBeNull();
    expect(within(catalog).getByText(/Sci-Fi, Thriller/)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
