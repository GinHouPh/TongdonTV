import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const DEFAULT_CONTAINER = "tongdontv-postgres";
const DEFAULT_USER = "tongdontv";
const DEFAULT_TABLES = [
  "users",
  "titles",
  "subscriptions",
  "payment_transactions",
  "entitlements",
  "audit_events",
];

function redactSecrets(text) {
  return text
    .replace(/postgresql:\/\/[^@\s]+@/gi, "postgresql://[REDACTED]@")
    .replace(/(?:PGPASSWORD|PASSWORD|SECRET|KEY)=[^\s]+/gi, "$1=[REDACTED]");
}

function runDockerPsql(containerName, pgUser, database, sql, inputSql = undefined) {
  const args = [
    "exec",
    "-i",
    containerName,
    "psql",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    pgUser,
    "-d",
    database,
    "-t",
    "-A",
  ];
  if (sql) {
    args.push("-c", sql);
  }
  return execFileSync("docker", args, {
    encoding: "utf8",
    input: inputSql,
    stdio: ["pipe", "pipe", "pipe"],
  });
}

function runDockerPgDump(containerName, pgUser, database) {
  return execFileSync(
    "docker",
    ["exec", containerName, "pg_dump", "--no-owner", "--no-privileges", "-U", pgUser, database],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
}

/**
 * Rehearses PostgreSQL backup (`pg_dump`) -> clean restore (`psql`) and verifies table row-count parity.
 * Leaves zero credential values in returned logs (DR-005).
 */
export async function runBackupAndRestoreRehearsal(options = {}) {
  const startMs = Date.now();
  const containerName = options.containerName ?? process.env.DOCKER_PG_CONTAINER ?? DEFAULT_CONTAINER;
  const pgUser = options.pgUser ?? process.env.POSTGRES_USER ?? DEFAULT_USER;
  const verifyTables = options.verifyTables ?? DEFAULT_TABLES;
  const suffix = String(Date.now());
  const sourceDb = `tongdontv_backup_src_${suffix}`;
  const targetDb = `tongdontv_backup_dst_${suffix}`;
  const logs = [];

  try {
    runDockerPsql(containerName, pgUser, "postgres", `CREATE DATABASE ${sourceDb};`);
    runDockerPsql(containerName, pgUser, "postgres", `CREATE DATABASE ${targetDb};`);

    const migrationPath = path.resolve(
      import.meta.dirname,
      "../../applications/backend/api/migrations/20261212040000_baseline.sql",
    );
    const baselineSql = readFileSync(migrationPath, "utf8");
    runDockerPsql(containerName, pgUser, sourceDb, undefined, baselineSql);

    // Seed baseline verification records for row-count parity checks
    runDockerPsql(
      containerName,
      pgUser,
      sourceDb,
      `
      INSERT INTO users (id, email, status)
      VALUES ('10000000-0000-4000-8000-000000000001', 'rehearsal@tongdontv.local', 'active');
      INSERT INTO titles (id, slug, type, title, maturity_rating, editorial_status)
      VALUES ('20000000-0000-4000-8000-000000000001', 'backup-check', 'movie', 'Backup Check', 'pg13', 'published');
      INSERT INTO plans (id, code, name, billing_interval, price_minor, currency)
      VALUES ('30000000-0000-4000-8000-000000000001', 'rehearsal_plan', 'Rehearsal', 'monthly', 999, 'USD');
      INSERT INTO subscriptions (id, user_id, plan_id, status, current_period_start, current_period_end, provider)
      VALUES ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'active', now(), now() + interval '30 days', 'stripe');
      INSERT INTO payment_transactions (id, user_id, subscription_id, provider, provider_event_id, amount_minor, currency, status)
      VALUES ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'stripe', 'evt_backup_1', 999, 'USD', 'succeeded');
      INSERT INTO entitlements (id, user_id, scope_type, scope_id, source_type, status, valid_from)
      VALUES ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'plan', '30000000-0000-4000-8000-000000000001', 'subscription', 'active', now());
      INSERT INTO audit_events (actor_user_id, actor_role, action, target_type, target_id, correlation_id, outcome)
      VALUES ('10000000-0000-4000-8000-000000000001', 'super_admin', 'ops.backup.rehearsal', 'database', '${sourceDb}', '70000000-0000-4000-8000-000000000001', 'success');
      `,
    );

    const dumpSql = runDockerPgDump(containerName, pgUser, sourceDb);
    logs.push(redactSecrets(`Backup dump generated (${Buffer.byteLength(dumpSql, "utf8")} bytes)`));

    runDockerPsql(containerName, pgUser, targetDb, undefined, dumpSql);

    const rowCounts = {};
    for (const table of verifyTables) {
      const srcCount = Number(
        runDockerPsql(containerName, pgUser, sourceDb, `SELECT COUNT(*) FROM ${table};`).trim(),
      );
      const dstCount = Number(
        runDockerPsql(containerName, pgUser, targetDb, `SELECT COUNT(*) FROM ${table};`).trim(),
      );
      rowCounts[table] = { source: srcCount, restored: dstCount };
      if (srcCount !== dstCount) {
        throw new Error(`Row count mismatch on ${table}: source=${srcCount}, restored=${dstCount}`);
      }
    }

    const combinedLog = logs.join("\n");
    const logsContainSecrets =
      /tongdontv_dev|PGPASSWORD=|postgresql:\/\/[^[\s]+@/i.test(combinedLog);

    const rtoSeconds = (Date.now() - startMs) / 1000;
    logs.push(redactSecrets(`Restore rehearsal succeeded in ${rtoSeconds.toFixed(2)}s`));

    return {
      ok: true,
      dumpBytes: Buffer.byteLength(dumpSql, "utf8"),
      rtoSeconds,
      rowCounts,
      logsContainSecrets,
      logs,
    };
  } finally {
    for (const db of [sourceDb, targetDb]) {
      try {
        runDockerPsql(
          containerName,
          pgUser,
          "postgres",
          `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${db}' AND pid <> pg_backend_pid(); DROP DATABASE IF EXISTS ${db};`,
        );
      } catch {
        // Best-effort cleanup
      }
    }
  }
}

if (import.meta.main) {
  const res = await runBackupAndRestoreRehearsal();
  process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
}
