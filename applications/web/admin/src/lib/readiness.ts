export type DependencyState = "up" | "down" | "unknown";

export type ReadinessState = "loading" | "ready" | "degraded" | "unreachable";

export interface ReadinessSnapshot {
  state: ReadinessState;
  checks: { postgres: DependencyState; redis: DependencyState };
  code: string | null;
  message: string;
  checkedAt: string | null;
}

const UNKNOWN_CHECKS = { postgres: "unknown", redis: "unknown" } as const;

const READINESS_STATES: readonly ReadinessState[] = [
  "loading",
  "ready",
  "degraded",
  "unreachable",
];

export function isReadinessSnapshot(value: unknown): value is ReadinessSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<ReadinessSnapshot>;
  const checks = candidate.checks as { postgres?: unknown; redis?: unknown } | undefined;
  return (
    typeof candidate.state === "string" &&
    READINESS_STATES.includes(candidate.state as ReadinessState) &&
    typeof candidate.message === "string" &&
    typeof checks === "object" &&
    checks !== null &&
    (checks.postgres === "up" || checks.postgres === "down" || checks.postgres === "unknown") &&
    (checks.redis === "up" || checks.redis === "down" || checks.redis === "unknown")
  );
}

function toDependencyState(value: unknown): DependencyState {
  return value === "up" || value === "down" ? value : "unknown";
}

function toErrorCode(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const error = (body as { error?: unknown }).error;
  if (typeof error !== "object" || error === null) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && /^ERR_[A-Z_]{1,64}$/.test(code) ? code : null;
}

/**
 * Maps a raw `GET /health/ready` response to a UI snapshot.
 * Only allow-listed fields and codes pass through, so a dependency message
 * that contains a connection string can never reach the browser (DR-005).
 */
export function mapReadiness(status: number | null, body: unknown): ReadinessSnapshot {
  if (status === 200 && typeof body === "object" && body !== null) {
    const payload = body as { status?: unknown; checks?: unknown };
    const checks = payload.checks;
    if (payload.status === "ready" && typeof checks === "object" && checks !== null) {
      const record = checks as { postgres?: unknown; redis?: unknown };
      return {
        state: "ready",
        checks: {
          postgres: toDependencyState(record.postgres),
          redis: toDependencyState(record.redis),
        },
        code: null,
        message: "Backend, database and cache are available.",
        checkedAt: new Date().toISOString(),
      };
    }
  }

  if (status === 503) {
    return {
      state: "degraded",
      checks: { ...UNKNOWN_CHECKS },
      code: toErrorCode(body),
      message: "Backend dependencies are unavailable.",
      checkedAt: new Date().toISOString(),
    };
  }

  return {
    state: "unreachable",
    checks: { ...UNKNOWN_CHECKS },
    code: null,
    message: "The backend readiness probe could not be reached.",
    checkedAt: new Date().toISOString(),
  };
}
