import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { createPostgresClient } from "@tongdontv/services/core";

const migrationDirectory = path.resolve(process.cwd(), "migrations");
const journalPath = path.join(migrationDirectory, "meta", "_journal.json");
const databaseUrl = process.env.TASK006_DATABASE_URL;
const client = databaseUrl ? createPostgresClient({ connectionString: databaseUrl }) : undefined;

afterAll(async () => {
  await client?.close();
});

describe("baseline PostgreSQL migration", () => {
  it("applies all baseline tables and rolls them back in a dedicated test database", async () => {
    const journal = JSON.parse(await readFile(journalPath, "utf8")) as {
      dialect?: string;
      entries?: Array<{ tag?: string }>;
    };
    expect(journal.dialect).toBe("postgresql");
    expect(journal.entries).toHaveLength(1);

    const migrationTag = journal.entries?.[0]?.tag;
    expect(migrationTag).toMatch(/^\d{14}_[a-z0-9_]+$/);
    const migrationFile = path.join(migrationDirectory, `${migrationTag}.sql`);
    const rollbackFile = path.join(migrationDirectory, `${migrationTag}.down.sql`);
    const [migrationSql, rollbackSql, files] = await Promise.all([
      readFile(migrationFile, "utf8"),
      readFile(rollbackFile, "utf8"),
      readdir(migrationDirectory),
    ]);
    expect(files).toContain(`${migrationTag}.sql`);
    expect(files).toContain(`${migrationTag}.down.sql`);
    expect(databaseUrl, "TASK006_DATABASE_URL must point to a disposable database named for this task").toBeTruthy();
    expect(new URL(databaseUrl!).pathname).toMatch(/task006/i);
    expect(client).toBeDefined();

    await client!.pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await client!.pool.query(migrationSql);
    const tables = await client!.pool.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name",
    );
    expect(tables.rows.map(({ table_name }) => table_name)).toEqual(
      expect.arrayContaining([
        "users",
        "profiles",
        "devices",
        "titles",
        "media_assets",
        "streaming_providers",
        "playback_sessions",
        "plans",
        "subscriptions",
        "payment_transactions",
        "entitlements",
        "audit_events",
      ]),
    );

    await client!.pool.query(rollbackSql);
    const remainingTables = await client!.pool.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
    );
    expect(remainingTables.rows[0]?.count).toBe("0");
  });
});
