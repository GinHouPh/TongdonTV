import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminUsersPage from "@/app/settings/admins/page";
import SecurityPolicyPage from "@/app/settings/security/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/settings/admins",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function renderWithQuery(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("CR-007 Module 14: Admin Users & Security/Access Policies", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAdminSessionStore.getState().clearSession();
  });

  afterEach(() => {
    cleanup();
  });

  it("enforces super_admin 403 guard on /settings/admins and /settings/security", () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "u-ed", email: "editor@tongdontv.local", status: "active" },
      accessToken: "at-ed",
      refreshToken: "rt-ed",
      roles: ["content_editor"],
      mfaVerified: true,
    });

    renderWithQuery(<AdminUsersPage />);
    expect(screen.getByText(/403 Forbidden/i)).toBeTruthy();

    cleanup();
    renderWithQuery(<SecurityPolicyPage />);
    expect(screen.getByText(/403 Forbidden/i)).toBeTruthy();
  });

  it("renders /settings/admins lifecycle (list, create with one-time MFA secret, update, reset MFA) with 0 axe-core violations", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "u-super", email: "super@tongdontv.local", status: "active" },
      accessToken: "at-super",
      refreshToken: "rt-super",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "adm-2",
                email: "ops@tongdontv.local",
                status: "active",
                mfaEnabled: true,
                roles: ["support_operator"],
                createdAt: "2026-12-13T00:00:00Z",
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
              id: "adm-3",
              email: "newadmin@tongdontv.local",
              status: "active",
              mfaEnabled: true,
              roles: ["content_editor"],
              createdAt: "2026-12-13T00:00:00Z",
            },
            oneTimeMfaSecret: "JBSWY3DPEHPK3PXPNEW",
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "adm-2",
              email: "ops@tongdontv.local",
              status: "suspended",
              mfaEnabled: true,
              roles: ["support_operator"],
              createdAt: "2026-12-13T00:00:00Z",
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "adm-2",
              email: "ops@tongdontv.local",
              status: "suspended",
              mfaEnabled: true,
              roles: ["support_operator"],
              createdAt: "2026-12-13T00:00:00Z",
            },
            oneTimeMfaSecret: "NEWROTATEDSECRET2345",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const { container } = renderWithQuery(<AdminUsersPage />);
    expect(await screen.findByText("ops@tongdontv.local")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("New operator email"), {
      target: { value: "newadmin@tongdontv.local" },
    });
    fireEvent.change(screen.getByLabelText("Initial password (min 12 chars)"), {
      target: { value: "StrongAdminPass!123" },
    });
    fireEvent.change(screen.getByLabelText("Assigned roles (comma-separated)"), {
      target: { value: "content_editor" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Invite Operator" }));

    expect(await screen.findByText(/JBSWY3DPEHPK3PXPNEW/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Suspend ops@tongdontv.local" }));
    await waitFor(() => {
      expect(screen.getByText(/suspended/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Reset MFA ops@tongdontv.local" }));
    expect(await screen.findByText(/NEWROTATEDSECRET2345/)).toBeTruthy();

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toEqual([]);
  });

  it("renders /settings/security metrics, denied/failure events, and updates policy with 0 axe-core violations", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "u-super", email: "super@tongdontv.local", status: "active" },
      accessToken: "at-super",
      refreshToken: "rt-super",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            policy: {
              mfaRequiredForAdmins: true,
              sessionIdleTimeoutMinutes: 60,
              maxFailedLoginAttempts: 5,
              lockoutDurationMinutes: 15,
              ipAllowlist: ["10.0.0.0/8"],
              updatedAt: "2026-12-13T00:00:00Z",
            },
            summary: { deniedEvents24h: 3, failedLogins24h: 2, activeAdminSessions: 4 },
            recentEvents: [
              {
                id: "sec-ev-1",
                actorRole: "content_editor",
                action: "admin.audit_logs.read",
                targetType: "audit_events",
                correlationId: "corr-1",
                outcome: "denied",
                createdAt: "2026-12-13T01:00:00Z",
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            policy: {
              mfaRequiredForAdmins: true,
              sessionIdleTimeoutMinutes: 30,
              maxFailedLoginAttempts: 3,
              lockoutDurationMinutes: 30,
              ipAllowlist: ["10.0.0.0/8", "192.168.1.0/24"],
              updatedAt: "2026-12-13T02:00:00Z",
            },
            summary: { deniedEvents24h: 3, failedLogins24h: 2, activeAdminSessions: 4 },
            recentEvents: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const { container } = renderWithQuery(<SecurityPolicyPage />);
    expect(await screen.findByText("admin.audit_logs.read")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Session idle timeout (minutes)"), {
      target: { value: "30" },
    });
    fireEvent.change(screen.getByLabelText("IP allowlist (comma or newline separated CIDR)"), {
      target: { value: "10.0.0.0/8, 192.168.1.0/24" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Security Policy" }));

    expect(await screen.findByText(/Security policy saved/i)).toBeTruthy();

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toEqual([]);
  });
});
