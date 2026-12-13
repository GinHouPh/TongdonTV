import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminProviders } from "@/components/admin-providers";
import AdminLoginPage from "@/app/login/page";
import RbacSettingsPage from "@/app/settings/rbac/page";
import AuditLogsPage from "@/app/audit/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe("Admin Console CR-013 Auth, RBAC Guards & Audit Viewer", () => {
  it("signs in directly with email and password when MFA is disabled (CR-013) and passes axe-core", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          user: { id: "a-1", email: "super@tongdontv.local", status: "active" },
          mfaRequired: false,
          tokens: { accessToken: "admin-jwt-direct", refreshToken: "rt-direct", expiresIn: 900 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const { container } = render(
      <AdminProviders>
        <AdminLoginPage />
      </AdminProviders>,
    );

    fireEvent.change(screen.getByLabelText("Operator email"), {
      target: { value: "super@tongdontv.local" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "SuperPassword!12345" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(useAdminSessionStore.getState().accessToken).toBe("admin-jwt-direct");
    });
    expect(screen.getByText(/Signed in as super@tongdontv\.local/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("still completes an explicit server MFA challenge on /login if mfaRequired=true is returned", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: "a-1", email: "super@tongdontv.local", status: "active" },
            mfaRequired: true,
            mfaChallengeToken: "chal-token-1",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: "a-1", email: "super@tongdontv.local", status: "active" },
            tokens: { accessToken: "admin-jwt-1", refreshToken: "rt-1", expiresIn: 900 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const { container } = render(
      <AdminProviders>
        <AdminLoginPage />
      </AdminProviders>,
    );

    fireEvent.change(screen.getByLabelText("Operator email"), {
      target: { value: "super@tongdontv.local" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "SuperPassword!12345" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    const mfaInput = await screen.findByLabelText("Authenticator code");
    fireEvent.change(mfaInput, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify MFA & Sign in" }));

    await waitFor(() => {
      expect(useAdminSessionStore.getState().accessToken).toBe("admin-jwt-1");
    });

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("denies RBAC settings to non-super_admin roles", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "a-2", email: "editor@tongdontv.local", status: "active" },
      accessToken: "editor-jwt",
      refreshToken: "rt-2",
      roles: ["content_editor"],
      mfaVerified: true,
    });

    render(
      <AdminProviders>
        <RbacSettingsPage />
      </AdminProviders>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/403 Forbidden|super_admin/i);
  });

  it("filters audit logs by action on /audit for super_admin", async () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "a-1", email: "super@tongdontv.local", status: "active" },
      accessToken: "super-jwt",
      refreshToken: "rt-1",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "ev-1",
                actorRole: "super_admin",
                action: "admin.rbac.role.create",
                targetType: "role",
                correlationId: "00000000-0000-4000-8000-000000000001",
                outcome: "success",
                createdAt: "2026-12-12T12:00:00Z",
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
            data: [],
            pagination: { total: 0, page: 1, limit: 50, pages: 0 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    render(
      <AdminProviders>
        <AuditLogsPage />
      </AdminProviders>,
    );

    await screen.findByText("admin.rbac.role.create");
    fireEvent.change(screen.getByLabelText("Filter by action"), {
      target: { value: "admin.provider.update" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
  });
});
