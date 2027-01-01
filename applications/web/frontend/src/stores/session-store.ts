import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { UserDto } from "@tongdontv/react-shared-models";
import { broadcastSignOut } from "@/lib/cross-tab-auth";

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
  signOutEverywhere: () => void;
}

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

function getSafeStorage(): StateStorage {
  if (
    typeof window !== "undefined" &&
    window.localStorage &&
    typeof window.localStorage.getItem === "function" &&
    typeof window.localStorage.setItem === "function" &&
    typeof window.localStorage.removeItem === "function"
  ) {
    return window.localStorage;
  }
  return noopStorage;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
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
      signOutEverywhere: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          activeProfileId: null,
        });
        broadcastSignOut();
      },
    }),
    {
      name: "tongdon_web_profile_pref_v1",
      storage: createJSONStorage(getSafeStorage),
      // Per TASK-025 security policy, never persist auth tokens in localStorage.
      partialize: (state) => ({
        activeProfileId: state.activeProfileId,
      }),
    },
  ),
);
