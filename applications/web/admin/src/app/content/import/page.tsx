"use client";

import { useEffect, type JSX } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

/**
 * Legacy entry point: /content/import used to host all three wizards as
 * tabs. Import now lives inside each library page (Content Studio >
 * Movies/TV Shows/Live TV/Videos/Shorts > Import), so this route redirects
 * to the Movies library import section — keeping the old ?source=tmdb|omdb|csv
 * deep-links working by carrying the chosen source along as ?source=.
 */
function LegacyImportRedirect(): JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const source = searchParams?.get("source") ?? null;

  useEffect(() => {
    const target =
      source === "omdb"
        ? "/content?section=import&source=omdb"
        : source === "csv"
          ? "/content?section=import&source=csv"
          : "/content?section=import&source=tmdb";
    router.replace(target);
  }, [router, source]);

  return <p>Redirecting to the import section…</p>;
}

export default function ContentImportPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <LegacyImportRedirect />
    </Suspense>
  );
}
