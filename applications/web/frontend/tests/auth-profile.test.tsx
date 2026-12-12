import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/components/providers";
import LoginPage from "@/app/auth/login/page";
import ProfilesPage from "@/app/profiles/page";
import AccountPage from "@/app/account/page";
import { useSessionStore } from "@/stores/session-store";

afterEach(() => {
  cleanup();
  useSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe("Consumer Web Auth, Profile Switch & Device Limit flows", () => {
  it("logs in a viewer via /auth/login and passes axe-core", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
          mfaRequired: false,
          tokens: { accessToken: "at-1", refreshToken: "rt-1", expiresIn: 900 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const { container } = render(
      <Providers>
        <LoginPage />
      </Providers>,
    );

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "viewer@tongdontv.local" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "VeryStrongPassword!123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(useSessionStore.getState().accessToken).toBe("at-1");
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const axeResults = await axe.run(container);
    expect(axeResults.violations).toEqual([]);
  });

  it("switches active profile on /profiles", async () => {
    useSessionStore.getState().setSession({
      user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
      accessToken: "at-1",
      refreshToken: "rt-1",
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            { id: "p-1", displayName: "Adult", maturityRating: "adult", isKids: false, preferredLocale: "en" },
            { id: "p-2", displayName: "Kids", maturityRating: "G", isKids: true, preferredLocale: "en" },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(
      <Providers>
        <ProfilesPage />
      </Providers>,
    );

    const kidsBtn = await screen.findByRole("button", { name: /Select Kids/i });
    fireEvent.click(kidsBtn);
    expect(useSessionStore.getState().activeProfileId).toBe("p-2");
  });

  it("displays ERR_AUTH_DEVICE_LIMIT when device registration returns 409 on /account", async () => {
    useSessionStore.getState().setSession({
      user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
      accessToken: "at-1",
      refreshToken: "rt-1",
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "ERR_AUTH_DEVICE_LIMIT",
              message: "Device limit reached. Remove an existing device to continue.",
              correlationId: "00000000-0000-4000-8000-000000000010",
            },
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ),
      );

    render(
      <Providers>
        <AccountPage />
      </Providers>,
    );

    await screen.findByRole("heading", { name: "Devices" });
    fireEvent.change(screen.getByLabelText("Device name"), { target: { value: "Living Room" } });
    fireEvent.click(screen.getByRole("button", { name: "Register this device" }));

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(/Device limit reached/);
  });
});
