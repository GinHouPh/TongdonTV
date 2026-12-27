import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

const routerPushMock = vi.fn();
const routerReplaceMock = vi.fn();
let currentPathname = "/dashboard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPushMock, replace: routerReplaceMock }),
  usePathname: () => currentPathname,
}));

import AdminLoginPage from "@/app/login/page";
import { AdminProviders } from "@/components/admin-providers";
import { AdminShell } from "@/components/admin-shell";
import { useAdminSessionStore } from "@/stores/admin-session-store";

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  routerPushMock.mockReset();
  routerReplaceMock.mockReset();
  currentPathname = "/dashboard";
  window.history.replaceState({}, "", "/");
  vi.restoreAllMocks();
});

describe("CR-048 Enterprise Admin Login & Unauthenticated Redirect", () => {
  it("redirects unauthenticated AdminShell visits to /login?next=... without rendering dashboard chrome", async () => {
    currentPathname = "/content/tv";
    render(
      <AdminProviders>
        <AdminShell title="TV Shows">
          <div>Protected TV Catalog</div>
        </AdminShell>
      </AdminProviders>,
    );

    await waitFor(() => {
      expect(routerReplaceMock).toHaveBeenCalledWith("/login?next=%2Fcontent%2Ftv");
    });
    expect(screen.queryByRole("navigation", { name: "Level 1 modules dock" })).not.toBeInTheDocument();
    expect(screen.queryByText("Protected TV Catalog")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue to Sign in" })).toHaveAttribute("href", "/login");
  });

  it("toggles password visibility, respects safe ?next= return path, and passes axe-core", async () => {
    window.history.replaceState({}, "", "/login?next=%2Fcontent%2Ftv");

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

    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");

    fireEvent.change(screen.getByLabelText("Operator email"), {
      target: { value: "super@tongdontv.local" },
    });
    fireEvent.change(passwordInput, {
      target: { value: "SuperPassword!12345" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(routerPushMock).toHaveBeenCalledWith("/content/tv");
    });

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("ignores unsafe external ?next= values and falls back to /dashboard", async () => {
    window.history.replaceState({}, "", "/login?next=//evil.example");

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

    render(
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
      expect(routerPushMock).toHaveBeenCalledWith("/dashboard");
    });
  });
});
