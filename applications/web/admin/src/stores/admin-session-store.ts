import { create } from "zustand";
import type { UserDto } from "@tongdontv/react-shared-models";

export interface AdminSessionState {
  user: UserDto | null;
  accessToken: string | null;
  refreshToken: string | null;
  roles: string[];
  mfaVerified: boolean;
  mfaChallengeToken: string | null;
  setChallenge: (payload: { user: UserDto | null; challengeToken: string }) => void;
  setSession: (payload: {
    user: UserDto;
    accessToken: string;
    refreshToken: string;
    roles: string[];
    mfaVerified: boolean;
  }) => void;
  clearSession: () => void;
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

export const useAdminSessionStore = create<AdminSessionState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  roles: [],
  mfaVerified: false,
  mfaChallengeToken: null,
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
    }),
}));
