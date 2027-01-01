"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type JSX, type ReactNode } from "react";
import { initStudioTheme, registerMediaCacheServiceWorker } from "@tongdontv/react-design-system";
import { DesktopArtworkProvider } from "@/components/desktop-artwork-provider";
import { DesktopPlaylistProvider } from "@/components/desktop-playlist-provider";
import { subscribeCrossTabSignOut } from "@/lib/cross-tab-auth";
import { useSessionStore } from "@/stores/session-store";

export function Providers({ children }: { children: ReactNode }): JSX.Element {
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

  useEffect(() => {
    initStudioTheme();
    void registerMediaCacheServiceWorker();
  }, []);

  useEffect(() => {
    return subscribeCrossTabSignOut(() => {
      useSessionStore.getState().clearSession();
      queryClient.clear();
    });
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <DesktopArtworkProvider>
        <DesktopPlaylistProvider>{children}</DesktopPlaylistProvider>
      </DesktopArtworkProvider>
    </QueryClientProvider>
  );
}
