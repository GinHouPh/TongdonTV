import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { UserDto } from "@tongdontv/react-shared-models";

export interface AdminSessionState {
  user: UserDto | null;
  accessToken: string | null;
  refreshToken: string | null;
  roles: string[];
  mfaVerified: boolean;
  mfaChallengeToken: string | null;
  // True while the persisted session is being restored/refreshed on first
  // load — the shell shows a "restoring" gate instead of flashing sign-in.
  hydrating: boolean;
  setChallenge: (payload: { user: UserDto | null; challengeToken: string }) => void;
  setSession: (payload: {
    user: UserDto;
    accessToken: string;
    refreshToken: string;
    roles: string[];
    mfaVerified: boolean;
  }) => void;
  clearSession: () => void;
  setHydrating: (value: boolean) => void;
}

export function decodeRolesFromJwt(token: string): string[] {
  try {
    const payloadSegment = token.split(".")[1];
    if (!payloadSegment) return [];
    const normalized = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(normalized);
    const parsed = JSON.parse(json) as { roles?: unknown };
    return Array.isArray(parsed.roles)
      ? parsed.roles.filter((r): r is string => typeof r === "string")
      : [];
  } catch {
    return [];
  }
}

/** JWT `exp` claim in seconds, or null when the token cannot be parsed. */
export function accessTokenExpirySeconds(token: string | null): number | null {
  if (!token) return null;
  try {
    const payloadSegment = token.split(".")[1];
    if (!payloadSegment) return null;
    const normalized = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const parsed = JSON.parse(atob(normalized)) as { exp?: unknown };
    return typeof parsed.exp === "number" ? parsed.exp : null;
  } catch {
    return null;
  }
}

/**
 * True when the access token is expired (or within `skewSeconds` of it).
 * An opaque/non-JWT token (no parseable `exp`) returns false: it cannot be
 * expiry-checked client-side, so session restore leaves it in place for the
 * API to validate rather than clearing a session it cannot prove is expired.
 */
export function isAccessTokenExpired(token: string | null, skewSeconds = 30): boolean {
  const exp = accessTokenExpirySeconds(token);
  if (exp === null) return false;
  return exp * 1000 <= Date.now() + skewSeconds * 1000;
}

// In-memory StateStorage fallback for environments without localStorage
// (SSR prerender, some test runners): persistence becomes a no-op there
// instead of throwing on every setSession/clearSession.
const memoryStorage = new Map<string, string>();
const safeStorage = {
  getItem: (name: string): string | null => {
    try {
      return typeof window !== "undefined" && window.localStorage
        ? window.localStorage.getItem(name)
        : (memoryStorage.get(name) ?? null);
    } catch {
      return memoryStorage.get(name) ?? null;
    }
  },
  setItem: (name: string, value: string): void => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(name, value);
        return;
      }
    } catch {
      // fall through to the in-memory map
    }
    memoryStorage.set(name, value);
  },
  removeItem: (name: string): void => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(name);
        return;
      }
    } catch {
      // fall through to the in-memory map
    }
    memoryStorage.delete(name);
  },
};

// The session (tokens included) is persisted to localStorage so a page
// refresh or browser restart keeps the operator signed in — previously the
// store was memory-only and every refresh logged the Admin out. Persisting
// tokens in localStorage matches the existing client apps in this repo;
// the refresh token is rotated by the API on each use (see session restore
// in admin-providers), and logout/password-reset revokes it server-side.
export const useAdminSessionStore = create<AdminSessionState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      roles: [],
      mfaVerified: false,
      mfaChallengeToken: null,
      // Start true so the first render shows the restoring gate instead of
      // flashing sign-in before the persisted session is rehydrated.
      hydrating: true,
      setChallenge: (payload) =>
        set({
          user: payload.user,
          mfaChallengeToken: payload.challengeToken,
          accessToken: null,
          refreshToken: null,
          mfaVerified: false,
        }),
      setSession: (payload) =>
        set({
          user: payload.user,
          accessToken: payload.accessToken,
          refreshToken: payload.refreshToken,
          roles: payload.roles,
          mfaVerified: payload.mfaVerified,
          mfaChallengeToken: null,
        }),
      clearSession: () =>
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          roles: [],
          mfaVerified: false,
          mfaChallengeToken: null,
          // A cleared session is settled — never re-enter the "restoring"
          // gate (sign-out used to leave the shell stuck on it forever).
          hydrating: false,
        }),
      setHydrating: (value) => set({ hydrating: value }),
    }),
    {
      name: "tongdontv-admin-session",
      version: 1,
      skipHydration: true,
      storage: createJSONStorage(() => safeStorage),
      // Do not persist the transient MFA challenge or hydration flag.
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        roles: state.roles,
        mfaVerified: state.mfaVerified,
      }),
    },
  ),
);
