"use client";

import { useEffect, type JSX } from "react";
import { useRouter } from "next/navigation";

export default function PublishingWorkflowIndexPage(): JSX.Element {
  const router = useRouter();

  useEffect(() => {
    router.replace("/content/publishing/review");
  }, [router]);

  return (
    <main style={{ padding: "24px", textAlign: "center" }}>
      <p>Redirecting to Review Queue…</p>
    </main>
  );
}
