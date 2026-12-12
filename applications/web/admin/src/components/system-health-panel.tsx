"use client";

import { useEffect, useState, type JSX } from "react";

interface HealthPayload {
  status?: "ready" | "degraded";
  checks?: {
    postgres?: "up" | "down";
    redis?: "up" | "down";
  };
}

export function SystemHealthPanel(): JSX.Element {
  const [payload, setPayload] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadHealth() {
      try {
        const response = await fetch("/api/admin/health", {
          cache: "no-store",
          signal: controller.signal,
        });
        const body = (await response.json()) as HealthPayload;
        setPayload(body);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setPayload({
          status: "degraded",
          checks: { postgres: "down", redis: "down" },
        });
      } finally {
        setLoading(false);
      }
    }

    void loadHealth();
    return () => controller.abort();
  }, []);

  const ready = payload?.status === "ready";

  return (
    <section aria-labelledby="system-health-heading">
      <h2 id="system-health-heading">System Health</h2>
      {loading ? (
        <p>Checking dependencies…</p>
      ) : ready ? (
        <p>All systems ready</p>
      ) : (
        <p>Dependencies unavailable</p>
      )}
    </section>
  );
}
