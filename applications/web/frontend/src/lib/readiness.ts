export type DependencyState = "up" | "down" | "unknown";

export type ServiceState = "checking" | "online" | "degraded" | "offline";

export interface ServiceSnapshot {
  state: ServiceState;
  label: string;
  checks: { postgres: DependencyState; redis: DependencyState };
  checkedAt: string | null;
}

const UNKNOWN_CHECKS = { postgres: "unknown", redis: "unknown" } as const;

export const SERVICE_LABELS: Record<ServiceState, string> = {
  checking: "Checking the service",
  online: "Service online",
  degraded: "Service degraded",
  offline: "Service offline",
};

function toDependencyState(value: unknown): DependencyState {
  return value === "up" || value === "down" ? value : "unknown";
}

/** Maps a raw `GET /health/ready` response to the consumer-facing service state. */
export function mapServiceState(status: number | null, body: unknown): ServiceSnapshot {
  if (status === 200 && typeof body === "object" && body !== null) {
    const payload = body as { status?: unknown; checks?: unknown };
    if (payload.status === "ready" && typeof payload.checks === "object" && payload.checks !== null) {
      const record = payload.checks as { postgres?: unknown; redis?: unknown };
      return {
        state: "online",
        label: SERVICE_LABELS.online,
        checks: {
          postgres: toDependencyState(record.postgres),
          redis: toDependencyState(record.redis),
        },
        checkedAt: new Date().toISOString(),
      };
    }
  }

  if (status === 503) {
    return {
      state: "degraded",
      label: SERVICE_LABELS.degraded,
      checks: { ...UNKNOWN_CHECKS },
      checkedAt: new Date().toISOString(),
    };
  }

  return {
    state: "offline",
    label: SERVICE_LABELS.offline,
    checks: { ...UNKNOWN_CHECKS },
    checkedAt: new Date().toISOString(),
  };
}

export function isServiceSnapshot(value: unknown): value is ServiceSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<ServiceSnapshot>;
  const checks = candidate.checks as { postgres?: unknown; redis?: unknown } | undefined;
  return (
    (candidate.state === "checking" ||
      candidate.state === "online" ||
      candidate.state === "degraded" ||
      candidate.state === "offline") &&
    typeof candidate.label === "string" &&
    typeof checks === "object" &&
    checks !== null &&
    (checks.postgres === "up" || checks.postgres === "down" || checks.postgres === "unknown") &&
    (checks.redis === "up" || checks.redis === "down" || checks.redis === "unknown")
  );
}
