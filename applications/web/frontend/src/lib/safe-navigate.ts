"use client";

import { useCallback, useContext } from "react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

export function useSafeNavigate(): (href: string) => void {
  const router = useContext(AppRouterContext);
  return useCallback(
    (href: string) => {
      if (router) {
        router.push(href);
      } else if (typeof window !== "undefined") {
        window.location.assign(href);
      }
    },
    [router],
  );
}
