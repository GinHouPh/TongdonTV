"use client";

import { useCallback, useEffect, useState, type JSX } from "react";
import { adminWebConfig } from "@/lib/config";
import { isReadinessSnapshot, mapReadiness, type ReadinessSnapshot } from "@/lib/readiness";

const INITIAL: ReadinessSnapshot = {
  state: "loading",
  checks: { postgres: "unknown", redis: "unknown" },
  code: null,
  message: "Checking backend readiness.",
  checkedAt: null,
};

export function ReadinessPanel(): JSX.Element {
  const [snapshot, setSnapshot] = useState<ReadinessSnapshot>(INITIAL);

  const load = useCallback(async (signal: AbortSignal) => {
    try {
      const response = await fetch("/api/readiness", { cache: "no-store", signal });
      const body: unknown = await response.json().catch(() => null);
      setSnapshot(isReadinessSnapshot(body) ? body : mapReadiness(null, null));
    } catch {
      if (!signal.aborted) setSnapshot(mapReadiness(null, null));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    const timer = setInterval(() => void load(controller.signal), adminWebConfig.readinessPollMs);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [load]);

  return (
    <section aria-labelledby="readiness-heading">
      <h2 id="readiness-heading">Service readiness</h2>
      <p>
        State:{" "}
        <strong data-testid="readiness-state" data-state={snapshot.state}>
          {snapshot.state}
        </strong>
      </p>
      <dl>
        <div>
          <dt>PostgreSQL</dt>
          <dd data-testid="dependency-postgres">{snapshot.checks.postgres}</dd>
        </div>
        <div>
          <dt>Redis</dt>
          <dd data-testid="dependency-redis">{snapshot.checks.redis}</dd>
        </div>
      </dl>
      {snapshot.state !== "ready" && snapshot.state !== "loading" ? (
        <p role="alert" data-testid="readiness-alert">
          {snapshot.message}
          {snapshot.code ? ` (${snapshot.code})` : null}
        </p>
      ) : null}
      {snapshot.state === "loading" ? <p role="status">Checking backend readiness.</p> : null}
    </section>
  );
}
