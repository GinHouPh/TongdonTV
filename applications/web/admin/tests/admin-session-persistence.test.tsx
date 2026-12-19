import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/content",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import ContentStudioPage from "@/app/content/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const STORAGE_KEY = "tongdontv-admin-session";

function makeJwt(expSecondsFromNow: number): string {
  const header = btoa(JSON.stringify({ alg: "none", typ: "JWT" }))
    .replace(/=+$/, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  const payload = btoa(
    JSON.stringify({
      sub: "ed-1",
      roles: ["content_editor", "reviewer_publisher"],
      exp: Math.floor(Date.now() / 1000) + expSecondsFromNow,
    }),
  )
    .replace(/=+$/, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `${header}.${payload}.sig`;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function seedPersistedSession(accessToken: string, refreshToken: string) {
  // Seed the exact storage zustand/persist reads (window.localStorage when
  // available, otherwise its in-memory fallback writes here too via the
  // store's safe storage — tests install window.localStorage in beforeEach).
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      state: {
        user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
        accessToken,
        refreshToken,
        roles: ["content_editor", "reviewer_publisher"],
        mfaVerified: false,
      },
      version: 1,
    }),
  );
}

beforeEach(() => {
  // jsdom in this repo's vitest setup does not expose window.localStorage
  // on the global `window` object (opaque origin), so install a minimal
  // in-memory Storage implementation the same way zustand/persist finds it.
  const data = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
    setItem: (key: string, value: string) => {
      data.set(key, String(value));
    },
  };
  Object.defineProperty(window, "localStorage", {
    value: storage,
    configurable: true,
  });
  // Some jsdom builds keep `localStorage` on the globalThis proxy only;
  // mirror it there so `window.localStorage` and the store's safe storage
  // (which reads `window.localStorage`) agree.
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
  });
  useAdminSessionStore.persist.clearStorage();
  useAdminSessionStore.getState().clearSession();
});

afterEach(() => {
  cleanup();
  useAdminSessionStore.getState().clearSession();
  useAdminSessionStore.persist.clearStorage();
  vi.restoreAllMocks();
});

describe("Admin session persistence across refresh (logout-on-refresh fix)", () => {
  it("stays signed in after a full page reload when the access token is still valid", async () => {
    seedPersistedSession(makeJwt(3600), "refresh-valid");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValue(
      json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } }),
    );

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    // Rehydrated session: library import section renders (no sign-in gate)
    // and only the titles-list fetch happened (no refresh call needed).
    // Rehydration is async (persist.rehydrate): wait for the token to land.
    await waitFor(() =>
      expect(useAdminSessionStore.getState().accessToken).toBeTruthy(),
    );
    expect(useAdminSessionStore.getState().hydrating).toBe(false);
    expect(await screen.findByTestId("library-import-section")).toBeInTheDocument();
    expect(screen.queryByText(/Administrator sign-in required/i)).not.toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.some(([url]) => String(url).includes("/auth/refresh")),
    ).toBe(false);
  });

  it("refreshes an expired access token on load and keeps the session", async () => {
    seedPersistedSession(makeJwt(-60), "refresh-old");
    const freshToken = makeJwt(900);
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/auth/refresh")) {
        return json({
          user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
          tokens: { accessToken: freshToken, refreshToken: "refresh-new", expiresIn: 900 },
        });
      }
      return json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } });
    });

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    await waitFor(() =>
      expect(useAdminSessionStore.getState().refreshToken).toBe("refresh-new"),
    );
    expect(useAdminSessionStore.getState().accessToken).toBe(freshToken);
    expect(await screen.findByTestId("library-import-section")).toBeInTheDocument();

    // The rotated refresh token is what got persisted for the next reload.
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as {
      state?: { refreshToken?: string };
    };
    expect(stored.state?.refreshToken).toBe("refresh-new");
  });

  it("does not hang on the restoring gate when the refresh never settles", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      seedPersistedSession(makeJwt(-60), "refresh-hangs");
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      fetchSpy.mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes("/auth/refresh")) {
          return new Promise<Response>(() => undefined); // never settles
        }
        return json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } });
      });

      render(
        <AdminProviders>
          <ContentStudioPage />
        </AdminProviders>,
      );

      // Advance past the restore budget: the gate must clear anyway.
      await vi.advanceTimersByTimeAsync(5000);
      await waitFor(() =>
        expect(useAdminSessionStore.getState().hydrating).toBe(false),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("clearSession settles immediately (sign-out must not re-enter the restoring gate)", () => {
    useAdminSessionStore.getState().setSession({
      user: { id: "ed-1", email: "editor@tongdontv.local", status: "active" },
      accessToken: makeJwt(3600),
      refreshToken: "rt-1",
      roles: ["content_editor"],
      mfaVerified: true,
    });
    useAdminSessionStore.getState().clearSession();
    expect(useAdminSessionStore.getState().hydrating).toBe(false);
    expect(useAdminSessionStore.getState().accessToken).toBeNull();
  });

  it("clears the session when refresh is rejected (revoked/expired refresh token)", async () => {
    seedPersistedSession(makeJwt(-60), "refresh-revoked");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/auth/refresh")) {
        return json(
          { error: { code: "INVALID_REFRESH_TOKEN", message: "Refresh token revoked" } },
          401,
        );
      }
      return json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } });
    });

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    await waitFor(() =>
      expect(useAdminSessionStore.getState().accessToken).toBeNull(),
    );
    expect(useAdminSessionStore.getState().refreshToken).toBeNull();
  });
});
