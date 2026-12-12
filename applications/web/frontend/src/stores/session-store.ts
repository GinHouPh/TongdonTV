import { create } from "zustand";
import type { UserDto } from "@tongdontv/react-shared-models";

export interface SessionState {
  user: UserDto | null;
  accessToken: string | null;
  refreshToken: string | null;
  activeProfileId: string | null;
  setSession: (payload: {
    user: UserDto;
    accessToken: string;
    refreshToken: string;
  }) => void;
  setActiveProfileId: (profileId: string | null) => void;
  clearSession: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  activeProfileId: null,
  setSession: (payload) =>
    set({
      user: payload.user,
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
    }),
  setActiveProfileId: (profileId) => set({ activeProfileId: profileId }),
  clearSession: () =>
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      activeProfileId: null,
    }),
}));
