import assert from "node:assert/strict";
import test from "node:test";
import { runBackupAndRestoreRehearsal } from "./backup-restore.mjs";

test("rehearses PostgreSQL backup and clean database restore via pg_dump/psql with zero secret leakage (DR-005)", async () => {
  const result = await runBackupAndRestoreRehearsal({
    containerName: process.env.DOCKER_PG_CONTAINER ?? "tongdontv-postgres",
    pgUser: process.env.POSTGRES_USER ?? "tongdontv",
    sourceDb: process.env.POSTGRES_SOURCE_DB ?? "task006_test",
    verifyTables: [
      "users",
      "titles",
      "subscriptions",
      "payment_transactions",
      "entitlements",
      "audit_events",
    ],
  });

  assert.equal(result.ok, true);
  assert.ok(result.dumpBytes > 0, "Backup SQL dump must be non-empty");
  assert.ok(result.rtoSeconds >= 0 && result.rtoSeconds < 3600, "RTO must stay under 1h");
  for (const table of [
    "users",
    "titles",
    "subscriptions",
    "payment_transactions",
    "entitlements",
    "audit_events",
  ]) {
    assert.ok(table in result.rowCounts, `Missing verified row count for ${table}`);
    assert.equal(result.rowCounts[table].source, result.rowCounts[table].restored);
  }
  assert.equal(result.logsContainSecrets, false);
});
