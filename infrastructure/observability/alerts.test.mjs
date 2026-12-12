import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { validatePrometheusAlerts } from "./validate-alerts.mjs";

const dir = import.meta.dirname;

test("validates Prometheus scrape config and runbook alert rules baseline", () => {
  const promRaw = readFileSync(path.join(dir, "prometheus.yml"), "utf8");
  const alertsRaw = readFileSync(path.join(dir, "alerts.yml"), "utf8");

  assert.match(promRaw, /alerts\.yml/);
  assert.match(promRaw, /job_name:\s*['"]?tongdontv-api['"]?/);

  const summary = validatePrometheusAlerts(alertsRaw);
  for (const requiredAlert of [
    "API_READINESS_DOWN",
    "API_HIGH_5XX",
    "PLAYBACK_AUTH_LATENCY_HIGH",
    "WEBHOOK_VERIFICATION_SPIKE",
    "FFMPEG_DLQ_NONZERO",
    "REDIS_CONCURRENCY_FALLBACK",
  ]) {
    assert.ok(summary.alerts.includes(requiredAlert), `Missing alert rule: ${requiredAlert}`);
  }
  assert.ok(summary.groupCount >= 1);
});
