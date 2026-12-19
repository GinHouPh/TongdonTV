"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { initStudioTheme } from "@tongdontv/react-design-system";
import { useEffect, useState, type JSX, type ReactNode } from "react";
import { createAdminApiClient } from "@/lib/api";
import {
  decodeRolesFromJwt,
  isAccessTokenExpired,
  useAdminSessionStore,
} from "@/stores/admin-session-store";

/**
 * Session restore on first load: the Admin session is persisted to
 * localStorage, so a refresh used to start signed-out (memory-only store).
 * Now the persisted session is rehydrated and, when the access token is
 * expired or about to expire, exchanged for fresh tokens via the refresh
 * endpoint. If refresh fails (revoked/expired/logged out elsewhere) the
 * session is cleared so the sign-in gate shows instead of a broken UI.
 */
function useSessionRestore(): void {
  useEffect(() => {
    let cancelled = false;
    // Do NOT setState before rehydrate() reads storage: persist writes the
    // current (empty) session on every set, which would overwrite the saved
    // session before it can be restored. `hydrating` starts true in the store.

    // Hydrate the persisted session first (skipHydration is used so SSR/prerender
    // and tests control when localStorage is read), then refresh if needed.
    // A rehydrate failure must not destroy a session that is already valid in
    // memory — only a rejected refresh clears the session.
    void useAdminSessionStore.persist
      .rehydrate()
      .catch(() => undefined)
      .then(() => {
        if (cancelled) return undefined;
        const restored = useAdminSessionStore.getState();

        if (!restored.accessToken && !restored.refreshToken) {
          return undefined;
        }

        if (!isAccessTokenExpired(restored.accessToken)) {
          return undefined;
        }

        if (!restored.refreshToken) {
          restored.clearSession();
          return undefined;
        }

        return createAdminApiClient()
          .refresh(restored.refreshToken)
          .then((res) => {
            if (cancelled) return;
            const roles = decodeRolesFromJwt(res.tokens.accessToken);
            useAdminSessionStore.getState().setSession({
              user: res.user ?? restored.user ?? { id: "operator", email: "", status: "active" },
              accessToken: res.tokens.accessToken,
              refreshToken: res.tokens.refreshToken,
              roles: roles.length > 0 ? roles : restored.roles,
              mfaVerified: restored.mfaVerified,
            });
          })
          .catch(() => {
            if (!cancelled) useAdminSessionStore.getState().clearSession();
          });
      })
      .finally(() => {
        if (!cancelled) useAdminSessionStore.getState().setHydrating(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);
}

export function AdminProviders({ children }: { children: ReactNode }): JSX.Element {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  useSessionRestore();

  useEffect(() => {
    initStudioTheme();
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
