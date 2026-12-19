"use client";

import { useEffect, type JSX } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

/**
 * Legacy entry point: /content/import used to host all three wizards as
 * tabs. They now live on their own pages (/content/import/tmdb|omdb|csv),
 * so this route redirects — honoring the old ?source=tmdb|omdb|csv
 * deep-links from the sidebar/bookmarks.
 */
function LegacyImportRedirect(): JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const source = searchParams?.get("source") ?? null;

  useEffect(() => {
    const target =
      source === "omdb" ? "/content/import/omdb" : source === "csv" ? "/content/import/csv" : "/content/import/tmdb";
    router.replace(target);
  }, [router, source]);

  return <p>Redirecting to the import page…</p>;
}

export default function ContentImportPage(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <LegacyImportRedirect />
    </Suspense>
  );
}
