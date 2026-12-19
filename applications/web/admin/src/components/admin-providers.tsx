"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { initStudioTheme } from "@tongdontv/react-design-system";
import { useEffect, useState, type JSX, type ReactNode } from "react";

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

  useEffect(() => {
    initStudioTheme();
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
