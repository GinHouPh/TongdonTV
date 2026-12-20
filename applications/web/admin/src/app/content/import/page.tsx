"use client";

import { useEffect, type JSX } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

/**
 * Legacy entry point: /content/import used to host all three wizards as
 * tabs. Import now lives on its own clean page (/content/import-wizard,
 * scoped per library via ?library=), so this route redirects there —
 * keeping the old ?source=tmdb|omdb|csv deep-links working by carrying the
 * chosen source along as ?source=.
 */
function LegacyImportRedirect(): JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const source = searchParams?.get("source") ?? null;

  useEffect(() => {
    const target =
      source === "omdb"
        ? "/content/import-wizard?library=movies&source=omdb"
        : source === "csv"
          ? "/content/import-wizard?library=movies&source=csv"
          : "/content/import-wizard?library=movies&source=tmdb";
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
