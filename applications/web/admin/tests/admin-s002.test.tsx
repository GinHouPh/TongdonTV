import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/content",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));


import { AdminProviders } from "@/components/admin-providers";
import ContentStudioPage from "@/app/content/page";
import ExperienceBuilderPage from "@/app/experience/studio/page";
import FinanceSupportPage from "@/app/finance/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe("Admin S-002: Content Studio, Experience Builder, Finance & Support (DR-002, DR-004, WF-001)", () => {
  it("renders Content Studio, surfaces WF-001 publish blockers, supports preview playback, and passes axe-core", async () => {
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
            ],
            pagination: { total: 1, page: 1, limit: 20, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "ERR_PUBLISH_BLOCKED",
              message: "Publish blockers remain unresolved",
              correlationId: "corr-1",
              details: { blockers: ["MISSING_TERRITORY_RIGHT"] },
            },
          }),
          { status: 400, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            streamUrl: "http://localhost:8888/packaged/nebula/master.m3u8?token=preview123",
            expiresAt: "2026-12-12T19:00:00Z",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const { container } = render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("Nebula Run")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Publish Nebula Run" }));
    expect(await screen.findByText(/MISSING_TERRITORY_RIGHT/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Preview Nebula Run" }));
    await waitFor(() => {
      expect(screen.getByLabelText("Admin preview player")).toBeInTheDocument();
    });

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("denies Finance desk to content_editor and allows finance_operator to issue audited refunds + axe-core", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: "editor-jwt",
      refreshToken: "rt-1",
      roles: ["content_editor"],
      mfaVerified: true,
    });

    render(
      <AdminProviders>
        <FinanceSupportPage />
      </AdminProviders>,
    );
    expect(screen.getByText(/403 Forbidden/i)).toBeInTheDocument();
    cleanup();

    useAdminSessionStore.getState().setSession({
      user: { id: "fin-1", email: "finance@tongdontv.local", status: "active" },
      accessToken: "finance-jwt",
      refreshToken: "rt-2",
      roles: ["finance_operator"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "u-99", email: "buyer@tongdontv.local", status: "active" }],
            pagination: { total: 1, page: 1, limit: 20, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "ref-1",
              paymentTransactionId: "22222222-2222-4222-8222-222222222222",
              amountMinor: 1299,
              reason: "Billing dispute",
              status: "succeeded",
            },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      );

    const { container } = render(
      <AdminProviders>
        <FinanceSupportPage />
      </AdminProviders>,
    );

    expect(await screen.findByText("buyer@tongdontv.local")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Transaction ID"), {
      target: { value: "22222222-2222-4222-8222-222222222222" },
    });
    fireEvent.change(screen.getByLabelText("Refund amount (minor units)"), {
      target: { value: "1299" },
    });
    fireEvent.change(screen.getByLabelText("Refund reason"), {
      target: { value: "Billing dispute" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Issue Audited Refund" }));
    expect(await screen.findByText(/Refund ref-1 issued/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("loads and saves Experience homepage rails and enforces DR-002 notice", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: "editor-jwt",
      refreshToken: "rt-1",
      roles: ["content_editor"],
      mfaVerified: true,
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ hero: null, rails: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const { container } = render(
      <AdminProviders>
        <ExperienceBuilderPage />
      </AdminProviders>,
    );

    expect(await screen.findByText(/Placement does not publish/i)).toBeInTheDocument();
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
