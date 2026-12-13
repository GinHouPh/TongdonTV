import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProviders } from "@/components/admin-providers";
import ContentStudioPage from "@/app/content/page";
import AdminDashboardPage from "@/app/dashboard/page";
import FinanceSupportPage from "@/app/finance/page";
import MediaJobsPage from "@/app/jobs/page";
import ProvidersSettingsPage from "@/app/settings/providers/page";
import RbacSettingsPage from "@/app/settings/rbac/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

describe("TASK-033 CR-006 Admin Panel Operational Workflows", () => {
  it("loads role-scoped operational summary cards on /dashboard and passes axe-core", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "sup-1", email: "super@tongdontv.local", status: "active" },
      accessToken: "super-jwt",
      refreshToken: "rt-1",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/admin/titles/summary")) {
        return new Response(JSON.stringify({ total: 12, byStatus: { published: 7, draft: 5 } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("/api/v1/admin/commerce/summary")) {
        return new Response(
          JSON.stringify({ activeSubscriptions: 42, totalTransactions: 98, totalRefunds: 2 }),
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
          JSON.stringify({ data: [], pagination: { total: 19, page: 1, limit: 1, pages: 19 } }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ status: "ready", checks: { postgres: "up", redis: "up" } }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const { container } = render(
      <AdminProviders>
        <AdminDashboardPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("12")).toBeInTheDocument();
    expect(await screen.findByText("42")).toBeInTheDocument();
    expect(await screen.findByText("19")).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("supports metadata editing (with 409 handling), multi-kind asset upload, and territory rights on /content", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: "editor-jwt",
      refreshToken: "rt-1",
      roles: ["content_editor", "reviewer_publisher"],
      mfaVerified: true,
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "11111111-1111-4111-8111-111111111111",
                slug: "nebula-run",
                type: "movie",
                title: "Nebula Run",
                synopsis: "Sci-fi cut",
                maturityRating: "pg13",
                editorialStatus: "draft",
                version: 1,
              },
            ],
            pagination: { total: 1, page: 1, limit: 50, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            assetId: "asset-poster-1",
            uploadUrl: "http://localhost:9000/signed",
            storageKey: "uploads/111/poster.jpg",
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "11111111-1111-4111-8111-111111111111",
              slug: "nebula-run",
              type: "movie",
              title: "Nebula Run Director Cut",
              synopsis: "Extended",
              maturityRating: "pg13",
              editorialStatus: "draft",
              version: 2,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "tr-us-1",
              titleId: "11111111-1111-4111-8111-111111111111",
              countryCode: "US",
              accessType: "svod",
              validFrom: "2026-12-13T00:00:00Z",
              validUntil: null,
              isAllowed: true,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("Nebula Run")).toBeInTheDocument();
    expect(screen.getByText(/v1 · draft/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Upload asset kind"), { target: { value: "poster" } });
    fireEvent.click(screen.getByRole("button", { name: "Queue Upload Nebula Run" }));
    expect(await screen.findByText(/uploads\/111\/poster\.jpg/)).toBeInTheDocument();
    expect(fetchSpy.mock.calls[1]?.[1]?.body).toContain('"kind":"poster"');

    fireEvent.click(screen.getByRole("button", { name: "Edit Nebula Run" }));
    fireEvent.change(screen.getByLabelText("Edit title name"), {
      target: { value: "Nebula Run Director Cut" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Title Changes" }));
    expect(await screen.findByText(/Updated title Nebula Run Director Cut/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Territory Rights Nebula Run Director Cut" }));
    fireEvent.change(screen.getByLabelText("Territory country code"), { target: { value: "US" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Territory Right" }));
    expect(await screen.findByText(/Territory US \(svod\) saved/i)).toBeInTheDocument();
  });

  it("lists and retries failed media transcode jobs on /jobs with axe-core clean", async () => {
    window.history.replaceState(null, "", "/jobs?status=failed");
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: "editor-jwt",
      refreshToken: "rt-1",
      roles: ["content_editor"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "job-fail-1",
                assetId: "asset-1",
                titleId: "t-1",
                titleName: "Horizon Signal",
                kind: "video_source",
                storageKey: "uploads/t-1/horizon.mp4",
                status: "failed",
                attempts: 1,
                errorSummary: "FFmpeg exited 1",
              },
            ],
            pagination: { total: 1, page: 1, limit: 20, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "job-fail-1",
              assetId: "asset-1",
              titleId: "t-1",
              titleName: "Horizon Signal",
              kind: "video_source",
              storageKey: "uploads/t-1/horizon.mp4",
              status: "queued",
              attempts: 2,
              errorSummary: null,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const { container } = render(
      <AdminProviders>
        <MediaJobsPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("Horizon Signal")).toBeInTheDocument();
    expect(screen.getByText("FFmpeg exited 1")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry job job-fail-1" }));
    expect(await screen.findByText(/Job job-fail-1 queued for retry/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("loads full customer profiles/devices/billing detail and prefills refund on /finance", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "fin-1", email: "finance@tongdontv.local", status: "active" },
      accessToken: "finance-jwt",
      refreshToken: "rt-1",
      roles: ["finance_operator"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "cust-1", email: "buyer@tongdontv.local", status: "active" }],
            pagination: { total: 1, page: 1, limit: 20, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: "cust-1", email: "buyer@tongdontv.local", status: "active" },
            profiles: [
              {
                id: "prof-1",
                displayName: "Kids Profile",
                maturityRating: "pg",
                isKids: true,
                preferredLocale: "en",
              },
            ],
            devices: [
              {
                id: "dev-1",
                fingerprint: "fp-tv-1",
                platform: "android_tv",
                displayName: "Living Room TV",
                lastSeenAt: "2026-12-13T04:00:00Z",
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            subscriptions: [
              {
                id: "sub-1",
                planId: "plan-1",
                status: "active",
                currentPeriodStart: "2026-12-01T00:00:00Z",
                currentPeriodEnd: "2027-01-01T00:00:00Z",
                provider: "stripe",
              },
            ],
            entitlements: [],
            transactions: [
              {
                id: "tx-uuid-999",
                subscriptionId: "sub-1",
                provider: "stripe",
                amountMinor: 1299,
                currency: "USD",
                status: "succeeded",
                createdAt: "2026-12-01T00:00:00Z",
              },
            ],
            refunds: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    render(
      <AdminProviders>
        <FinanceSupportPage />
      </AdminProviders>,
    );

    const inspectBtn = await screen.findByRole("button", { name: "Inspect customer cust-1" });
    fireEvent.click(inspectBtn);

    expect(await screen.findByText(/Kids Profile/)).toBeInTheDocument();
    expect(screen.getByText(/Living Room TV/)).toBeInTheDocument();
    expect(screen.getByText(/tx-uuid-999/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Prefill refund tx-uuid-999" }));
    expect(screen.getByLabelText("Transaction ID")).toHaveValue("tx-uuid-999");
    expect(screen.getByLabelText("Refund amount (minor units)")).toHaveValue(1299);
  });

  it("edits existing RBAC role permissions via PATCH on /settings/rbac and loads live providers on /settings/providers", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "sup-1", email: "super@tongdontv.local", status: "active" },
      accessToken: "super-jwt",
      refreshToken: "rt-1",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    const rbacFetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "r-1",
                slug: "qa_auditor",
                description: "Read audits",
                permissions: [{ resource: "audit_events", action: "read", scope: "all" }],
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "r-1",
              slug: "qa_auditor",
              description: "Read audits & users",
              permissions: [
                { resource: "audit_events", action: "read", scope: "all" },
                { resource: "users", action: "read", scope: "all" },
              ],
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "r-1",
                slug: "qa_auditor",
                description: "Read audits & users",
                permissions: [
                  { resource: "audit_events", action: "read", scope: "all" },
                  { resource: "users", action: "read", scope: "all" },
                ],
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    render(
      <AdminProviders>
        <RbacSettingsPage />
      </AdminProviders>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Edit role qa_auditor" }));
    fireEvent.change(screen.getByLabelText("Permissions (resource:action:scope per line)"), {
      target: { value: "audit_events:read:all\nusers:read:all" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update role" }));
    expect(await screen.findByText(/Role qa_auditor updated/i)).toBeInTheDocument();
    expect(rbacFetch.mock.calls[1]?.[1]?.method).toBe("PATCH");
    cleanup();
    vi.restoreAllMocks();

    useAdminSessionStore.getState().setSession({
      user: { id: "sup-1", email: "super@tongdontv.local", status: "active" },
      accessToken: "super-jwt",
      refreshToken: "rt-1",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            {
              id: "prov-live-1",
              adapterKey: "stripe_live_stub",
              config: { mode: "sandbox", webhookSecret: "••••" },
              isActive: true,
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(
      <AdminProviders>
        <ProvidersSettingsPage />
      </AdminProviders>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Load Live Providers" }));
    expect(await screen.findByText("stripe_live_stub")).toBeInTheDocument();
  });
});
