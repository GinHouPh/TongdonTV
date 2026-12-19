"use client";

import { useEffect, type JSX } from "react";
import { useRouter } from "next/navigation";

/**
 * Legacy entry point: import no longer lives on its own page — each library
 * (Movies, TV Shows, Live TV, Videos, Shorts) carries its own Import section.
 * This route redirects to the Movies library import section; older deep-links
 * that expected the standalone TMDb page land in the right place.
 */
export default function LegacyTmdbImportRedirect(): JSX.Element {
  const router = useRouter();

  useEffect(() => {
    router.replace("/content?section=import");
  }, [router]);

  return <p>Redirecting to Movies import…</p>;
}
