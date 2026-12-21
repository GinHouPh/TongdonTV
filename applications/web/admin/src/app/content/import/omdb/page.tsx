"use client";

import { useEffect, type JSX } from "react";
import { useRouter } from "next/navigation";

/**
 * Legacy entry point: import lives on the clean /content/import-wizard page
 * (scoped per library via ?library=). This route redirects there with the
 * OMDb source preselected.
 */
export default function LegacyOmdbImportRedirect(): JSX.Element {
  const router = useRouter();

  useEffect(() => {
    router.replace("/content/import-wizard?library=movies&source=omdb");
  }, [router]);

  return <p>Redirecting to Movies import…</p>;
}
