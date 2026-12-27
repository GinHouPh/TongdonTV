import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import AdminDashboardPage from "@/app/dashboard/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

describe("CR-007 Module 1: Dashboard Business & Streaming Analytics", () => {
  it("loads role-scoped Business & Streaming Analytics, switches date range (7d/30d/90d), exports CSV, and has 0 axe violations", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "sup-1", email: "super@tongdontv.local", status: "active" },
      accessToken: "super-jwt",
      refreshToken: "rt-1",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    const requestedRanges: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/admin/analytics/business")) {
        const range = new URL(url, "http://127.0.0.1").searchParams.get("range") ?? "30d";
        requestedRanges.push(`biz:${range}`);
        return new Response(
          JSON.stringify({
            range,
            revenueMinor: range === "7d" ? 2598 : 12990,
            refundedMinor: 1299,
            refundCount: 1,
            transactionCount: range === "7d" ? 2 : 10,
            activeSubscriptions: 24,
            trialingSubscriptions: 3,
            canceledSubscriptions: 1,
            subscriptionsByPlan: [{ planCode: "mvp_std", planName: "MVP Standard", count: 24 }],
            revenueTrend: [{ date: "2026-12-13", revenueMinor: 2598, transactions: 2 }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/admin/analytics/streaming")) {
        const range = new URL(url, "http://127.0.0.1").searchParams.get("range") ?? "30d";
        requestedRanges.push(`stream:${range}`);
        return new Response(
          JSON.stringify({
            range,
            activeSessions: 7,
            totalSessions: 55,
            completedWatches: 31,
            averagePositionSeconds: 740,
            sessionsByPlatform: { web: 40, tv: 15 },
            topTitles: [{ titleId: "t-1", title: "Nebula Odyssey", sessions: 28 }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/admin/titles/summary")) {
        return new Response(JSON.stringify({ total: 12, byStatus: { published: 7 } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("/api/v1/admin/commerce/summary")) {
        return new Response(
          JSON.stringify({ activeSubscriptions: 24, totalTransactions: 10, totalRefunds: 1 }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/admin/jobs")) {
        return new Response(
          JSON.stringify({ data: [], pagination: { total: 4, page: 1, limit: 1, pages: 4 } }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/admin/audit-logs")) {
        return new Response(
          JSON.stringify({ data: [], pagination: { total: 9, page: 1, limit: 1, pages: 9 } }),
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

    expect(await screen.findByText("Business Analytics")).toBeInTheDocument();
    expect(await screen.findByText("Streaming Analytics")).toBeInTheDocument();
    expect(await screen.findByText(/MVP Standard/i)).toBeInTheDocument();
    expect(await screen.findByText(/Nebula Odyssey/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Analytics range"), { target: { value: "7d" } });
    expect(await screen.findByText(/2598 minor/)).toBeInTheDocument();
    expect(requestedRanges).toContain("biz:7d");
    expect(requestedRanges).toContain("stream:7d");

    fireEvent.click(screen.getByRole("button", { name: "Export Business Analytics CSV" }));
    expect(await screen.findByText(/metric,value/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
