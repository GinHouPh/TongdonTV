"use client";

import { useEffect, type JSX } from "react";
import { useRouter } from "next/navigation";

/**
 * Legacy entry point: import lives on the clean /content/import-wizard page
 * (scoped per library via ?library=). This route redirects there with the
 * TMDb source preselected; older deep-links that expected the standalone
 * TMDb page land in the right place.
 */
export default function LegacyTmdbImportRedirect(): JSX.Element {
  const router = useRouter();

  useEffect(() => {
    router.replace("/content/import-wizard?library=movies&source=tmdb");
  }, [router]);

  return <p>Redirecting to Movies import…</p>;
}
