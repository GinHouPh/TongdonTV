import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import AdminRootPage from "@/app/page";
import { AdminShell } from "@/components/admin-shell";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  redirectMock.mockClear();
});

describe("TASK-083 CR-024 Admin Root Dashboard Redirect", () => {
  it("redirects / directly to /dashboard instead of rendering the walking skeleton", () => {
    expect(() => AdminRootPage()).toThrow("NEXT_REDIRECT:/dashboard");
    expect(redirectMock).toHaveBeenCalledWith("/dashboard");
  });

  it("links sidebar System Health to /dashboard#system-health inside AdminShell", () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "u-1", email: "admin@tongdontv.local", status: "active" },
      accessToken: "jwt-1",
      refreshToken: "rt-1",
      roles: ["super_admin"],
      mfaVerified: true,
    });

    render(
      <AdminShell title="Admin Dashboard">
        <div>Dashboard Body</div>
      </AdminShell>,
    );

    const healthLink = screen.getByRole("link", { name: "System Health" });
    expect(healthLink).toHaveAttribute("href", "/dashboard#system-health");
  });
});
