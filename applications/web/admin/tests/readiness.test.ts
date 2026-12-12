import { describe, expect, it } from "vitest";
import { isReadinessSnapshot, mapReadiness } from "../src/lib/readiness.js";

describe("isReadinessSnapshot", () => {
  it("accepts a mapped snapshot from the proxy route", () => {
    expect(
      isReadinessSnapshot({
        state: "degraded",
        checks: { postgres: "unknown", redis: "unknown" },
        code: "ERR_PROVIDER_UNAVAILABLE",
        message: "Backend dependencies are unavailable.",
        checkedAt: null,
      }),
    ).toBe(true);
  });

  it("rejects a raw readiness payload", () => {
    expect(isReadinessSnapshot({ status: "ready", checks: { postgres: "up", redis: "up" } })).toBe(
      false,
    );
  });
});

describe("mapReadiness", () => {
  it("maps a 200 ready payload to the ready state", () => {
    const result = mapReadiness(200, {
      status: "ready",
      checks: { postgres: "up", redis: "up" },
    });

    expect(result.state).toBe("ready");
    expect(result.checks).toEqual({ postgres: "up", redis: "up" });
    expect(result.code).toBeNull();
  });

  it("maps a 503 error envelope to the degraded state", () => {
    const result = mapReadiness(503, {
      error: {
        code: "ERR_PROVIDER_UNAVAILABLE",
        message: "Dependencies unavailable",
        correlationId: "req-1",
      },
    });

    expect(result.state).toBe("degraded");
    expect(result.code).toBe("ERR_PROVIDER_UNAVAILABLE");
    expect(result.checks).toEqual({ postgres: "unknown", redis: "unknown" });
  });

  it("maps an unreachable or malformed response to the unreachable state", () => {
    expect(mapReadiness(null, null).state).toBe("unreachable");
    expect(mapReadiness(500, { error: { code: "ERR_INTERNAL" } }).state).toBe("unreachable");
    expect(mapReadiness(200, { status: "ready" }).state).toBe("unreachable");
  });

  it("never surfaces raw connection strings or unknown fields (DR-005)", () => {
    const result = mapReadiness(503, {
      error: {
        code: "ERR_PROVIDER_UNAVAILABLE",
        message: "connect ECONNREFUSED postgresql://user:secret@localhost:5432/tongdontv",
        correlationId: "req-2",
      },
    });

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("postgresql://");
    expect(serialized).not.toContain("secret");
    expect(result.message).toBe("Backend dependencies are unavailable.");
  });

  it("rejects unexpected status codes in the readiness payload", () => {
    const result = mapReadiness(200, {
      status: "ready",
      checks: { postgres: "broken", redis: "up" },
    });

    expect(result.checks.postgres).toBe("unknown");
    expect(result.checks.redis).toBe("up");
  });
});
