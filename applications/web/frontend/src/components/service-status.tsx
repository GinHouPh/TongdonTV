"use client";

import { useCallback, useEffect, useState, type JSX } from "react";
import { consumerWebConfig } from "@/lib/config";
import { isServiceSnapshot, mapServiceState, SERVICE_LABELS, type ServiceSnapshot } from "@/lib/readiness";

const INITIAL: ServiceSnapshot = {
  state: "checking",
  label: SERVICE_LABELS.checking,
  checks: { postgres: "unknown", redis: "unknown" },
  checkedAt: null,
};

export function ServiceStatus(): JSX.Element {
  const [snapshot, setSnapshot] = useState<ServiceSnapshot>(INITIAL);

  const load = useCallback(async (signal: AbortSignal) => {
    try {
      const response = await fetch("/api/readiness", { cache: "no-store", signal });
      const body: unknown = await response.json().catch(() => null);
      setSnapshot(isServiceSnapshot(body) ? body : mapServiceState(null, null));
    } catch {
      if (!signal.aborted) setSnapshot(mapServiceState(null, null));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    const timer = setInterval(() => void load(controller.signal), consumerWebConfig.readinessPollMs);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [load]);

  return (
    <section aria-labelledby="service-status-heading" className="status-card">
      <h2 id="service-status-heading">Service status</h2>
      <p className="status-line">
        <span className="status-dot" data-state={snapshot.state} aria-hidden="true" />
        <strong data-testid="service-state" data-state={snapshot.state}>
          {snapshot.label}
        </strong>
      </p>
      <ul className="checks">
        <li>
          Catalogue database <span data-testid="dependency-postgres">{snapshot.checks.postgres}</span>
        </li>
        <li>
          Session cache <span data-testid="dependency-redis">{snapshot.checks.redis}</span>
        </li>
      </ul>
      {snapshot.state === "degraded" || snapshot.state === "offline" ? (
        <p role="status" data-testid="service-notice">
          Playback and sign-in may be slow. We are working on it.
        </p>
      ) : null}
    </section>
  );
}
