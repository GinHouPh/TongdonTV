import { describe, expect, it } from "vitest";
import { isServiceSnapshot, mapServiceState } from "../src/lib/readiness.js";

describe("mapServiceState", () => {
  it("maps a ready payload to the online state", () => {
    const result = mapServiceState(200, {
      status: "ready",
      checks: { postgres: "up", redis: "up" },
    });

    expect(result.state).toBe("online");
    expect(result.label).toBe("Service online");
    expect(result.checks).toEqual({ postgres: "up", redis: "up" });
  });

  it("maps a 503 response to the degraded state", () => {
    const result = mapServiceState(503, {
      error: { code: "ERR_PROVIDER_UNAVAILABLE", message: "Dependencies unavailable" },
    });

    expect(result.state).toBe("degraded");
    expect(result.label).toBe("Service degraded");
    expect(result.checks).toEqual({ postgres: "unknown", redis: "unknown" });
  });

  it("maps an unreachable API to the offline state", () => {
    expect(mapServiceState(null, null).state).toBe("offline");
    expect(mapServiceState(500, { error: { code: "ERR_INTERNAL" } }).state).toBe("offline");
  });

  it("keeps only allow-listed dependency values", () => {
    const result = mapServiceState(200, {
      status: "ready",
      checks: { postgres: "postgresql://user:secret@db:5432/app", redis: "down" },
    });

    expect(result.checks.postgres).toBe("unknown");
    expect(result.checks.redis).toBe("down");
    expect(JSON.stringify(result)).not.toContain("secret");
  });
});

describe("isServiceSnapshot", () => {
  it("accepts a proxy snapshot and rejects a raw payload", () => {
    expect(
      isServiceSnapshot({
        state: "online",
        label: "Service online",
        checks: { postgres: "up", redis: "up" },
        checkedAt: null,
      }),
    ).toBe(true);
    expect(isServiceSnapshot({ status: "ready", checks: { postgres: "up", redis: "up" } })).toBe(
      false,
    );
  });
});
