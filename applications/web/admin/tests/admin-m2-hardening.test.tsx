import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProviders } from "@/components/admin-providers";
import AuditLogsPage from "@/app/audit/page";
import ContentStudioPage from "@/app/content/page";
import ExperienceBuilderPage from "@/app/experience/studio/page";
import FinanceSupportPage from "@/app/finance/page";
import ProvidersSettingsPage from "@/app/settings/providers/page";
import { maskProviderConfig } from "@/lib/mask-secrets";
import { useAdminSessionStore } from "@/stores/admin-session-store";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => "/content",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

describe("TASK-024 PLAT-ADMIN Hardening", () => {
  it("masks secret keys cleanly in maskProviderConfig (DR-005)", () => {
    const masked = maskProviderConfig({
      baseUrl: "http://localhost:8888",
      signingSecret: "super-secret-hmac-value",
      webhookSecret: "whsec_live_12345",
      apiKey: "sk_test_abc",
      region: "us-east-1",
    });

    expect(masked.baseUrl).toBe("http://localhost:8888");
    expect(masked.region).toBe("us-east-1");
    expect(masked.signingSecret).toBe("••••");
    expect(masked.webhookSecret).toBe("••••");
    expect(masked.apiKey).toBe("••••");
  });

  it("supports bookmarkable filters, empty-filter clear CTA, and bulk-safe review transitions on /content", async () => {
    window.history.replaceState(null, "", "/content?q=alpha&maturity=r");
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: "editor-jwt",
      refreshToken: "rt-1",
      roles: ["content_editor", "reviewer_publisher"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch")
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
              },
              {
                id: "22222222-2222-4222-8222-222222222222",
                slug: "solar-drift",
                type: "series",
                title: "Solar Drift",
                synopsis: "Deep space",
                maturityRating: "pg13",
              },
            ],
            pagination: { total: 2, page: 1, limit: 20, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "11111111-1111-4111-8111-111111111111", status: "updated" }],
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
                slug: "nebula-run",
                type: "movie",
                title: "Nebula Run",
                synopsis: "Sci-fi cut",
                maturityRating: "pg13",
                editorialStatus: "review",
              },
              {
                id: "22222222-2222-4222-8222-222222222222",
                slug: "solar-drift",
                type: "series",
                title: "Solar Drift",
                synopsis: "Deep space",
                maturityRating: "pg13",
              },
            ],
            pagination: { total: 2, page: 1, limit: 20, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const { container } = render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    expect(await screen.findByText(/No titles match current filters/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear title filters" }));

    expect(await screen.findByText("Nebula Run")).toBeInTheDocument();
    expect(screen.getByText("Solar Drift")).toBeInTheDocument();
    expect(window.location.search).toBe("");

    fireEvent.change(screen.getByLabelText("Search titles"), { target: { value: "nebula" } });
    expect(window.location.search).toContain("q=nebula");
    expect(screen.queryByText("Solar Drift")).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Select Nebula Run"));
    fireEvent.click(screen.getByRole("button", { name: /Submit for Review/i }));
    expect(
      await screen.findByText(/Submitted for review: 1 updated, 0 blocked/i),
    ).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("renders 10-foot TV layout preview and bookmarkable platform state on /experience", async () => {
    window.history.replaceState(null, "", "/experience?platform=tv");
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: "editor-jwt",
      refreshToken: "rt-1",
      roles: ["content_editor"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          hero: { title: "10-Foot Featured" },
          rails: [
            {
              id: "rail-1",
              title: "TV Spotlight",
              items: [
                {
                  id: "t-1",
                  slug: "cosmos-one",
                  type: "movie",
                  title: "Cosmos One",
                  maturityRating: "pg13",
                },
              ],
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const { container } = render(
      <AdminProviders>
        <ExperienceBuilderPage />
      </AdminProviders>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Open TV preview" }));
    expect(await screen.findByText(/10-Foot TV Safe-Area Preview/i)).toBeInTheDocument();
    expect(screen.getByTestId("device-preview-tv")).toBeInTheDocument();
    expect(screen.getByText("Cosmos One")).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("syncs bookmarkable email filter and shows audited refund impact on /finance", async () => {
    window.history.replaceState(null, "", "/finance?email=buyer@tongdontv.local");
    useAdminSessionStore.getState().setSession({
      user: { id: "fin-1", email: "finance@tongdontv.local", status: "active" },
      accessToken: "finance-jwt",
      refreshToken: "rt-1",
      roles: ["finance_operator"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [{ id: "u-1", email: "buyer@tongdontv.local", status: "active" }],
          pagination: { total: 1, page: 1, limit: 20, pages: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(
      <AdminProviders>
        <FinanceSupportPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("buyer@tongdontv.local")).toBeInTheDocument();
    expect(screen.getByText(/immutable ledger & audit_events record/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Filter by customer email")).toHaveValue("buyer@tongdontv.local");
  });

  it("persists bookmarkable action and outcome filters on /audit", async () => {
    window.history.replaceState(null, "", "/audit?action=admin.provider.update&outcome=success");
    useAdminSessionStore.getState().setSession({
      user: { id: "sup-1", email: "super@tongdontv.local", status: "active" },
      accessToken: "super-jwt",
      refreshToken: "rt-1",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            {
              id: "ev-2",
              actorRole: "super_admin",
              action: "admin.provider.update",
              targetType: "provider",
              correlationId: "corr-2",
              outcome: "success",
              createdAt: "2026-12-13T04:00:00Z",
            },
          ],
          pagination: { total: 1, page: 1, limit: 50, pages: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(
      <AdminProviders>
        <AuditLogsPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("admin.provider.update")).toBeInTheDocument();
    expect(screen.getByLabelText("Filter by action")).toHaveValue("admin.provider.update");
    expect(screen.getByLabelText("Outcome filter")).toHaveValue("success");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("enforces super_admin RBAC and renders masked secrets (••••) on /settings/providers", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: "editor-jwt",
      refreshToken: "rt-1",
      roles: ["content_editor"],
      mfaVerified: true,
    });

    render(
      <AdminProviders>
        <ProvidersSettingsPage />
      </AdminProviders>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/403 Forbidden/i);
    cleanup();

    useAdminSessionStore.getState().setSession({
      user: { id: "sup-1", email: "super@tongdontv.local", status: "active" },
      accessToken: "super-jwt",
      refreshToken: "rt-1",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "prov-streaming-1",
          adapterKey: "mediamtx",
          config: { baseUrl: "http://localhost:8888", signingSecret: "new-secret-masked" },
          isActive: true,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const { container } = render(
      <AdminProviders>
        <ProvidersSettingsPage />
      </AdminProviders>,
    );

    expect(screen.getByRole("heading", { name: "Providers & Secrets" })).toBeInTheDocument();
    expect(screen.getAllByText("••••").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/sk_test_|whsec_/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("New signing secret (optional rotation)"), {
      target: { value: "rotated-hmac-secret" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Provider Config" }));

    expect(await screen.findByText(/Provider configuration saved/i)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
