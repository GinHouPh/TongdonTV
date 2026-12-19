"use client";

import { useEffect, type JSX } from "react";
import { useRouter } from "next/navigation";

/**
 * Legacy entry point: import now lives inside each library page
 * (Content Studio > Movies/TV Shows/Live TV/Videos/Shorts > Import).
 * This route redirects to the Movies library import section.
 */
export default function LegacyOmdbImportRedirect(): JSX.Element {
  const router = useRouter();

  useEffect(() => {
    router.replace("/content?section=import");
  }, [router]);

  return <p>Redirecting to Movies import…</p>;
}
