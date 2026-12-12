"use client";

import { useEffect, useState } from "react";

interface HealthPayload {
  status?: "ready" | "degraded";
  checks?: {
    postgres?: "up" | "down";
    redis?: "up" | "down";
  };
}

export default function AdminHealthPage() {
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
    <main>
      <section className="panel" aria-labelledby="health-heading">
        <p className="eyebrow">TongdonTV Administration</p>
        <h1 id="health-heading">System Health</h1>

        {loading ? (
          <p className="status-message">Checking dependencies…</p>
        ) : ready ? (
          <p className="status-message ready">All systems ready</p>
        ) : (
          <p className="status-message degraded">Dependencies unavailable</p>
        )}

        <div className="checks">
          <article>
            <span>PostgreSQL</span>
            <strong>{payload?.checks?.postgres === "up" ? "Up" : payload ? "Down" : "Checking"}</strong>
          </article>
          <article>
            <span>Redis</span>
            <strong>{payload?.checks?.redis === "up" ? "Up" : payload ? "Down" : "Checking"}</strong>
          </article>
        </div>
      </section>
    </main>
  );
}
