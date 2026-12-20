"use client";

import { useEffect, type JSX } from "react";
import { useRouter } from "next/navigation";

/**
 * Legacy entry point: import lives on the clean /content/import-wizard page
 * (scoped per library via ?library=). This route redirects there with the
 * CSV source preselected.
 */
export default function LegacyCsvImportRedirect(): JSX.Element {
  const router = useRouter();

  useEffect(() => {
    router.replace("/content/import-wizard?library=movies&source=csv");
  }, [router]);

  return <p>Redirecting to Movies import…</p>;
}
