import { execFileSync } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createPostgresClient } from "@tongdontv/services/core";

const migrationDirectory = path.resolve(process.cwd(), "migrations");
const journalPath = path.join(migrationDirectory, "meta", "_journal.json");
const databaseUrl = process.env.DATABASE_URL;
const client = databaseUrl ? createPostgresClient({ connectionString: databaseUrl }) : undefined;

afterAll(async () => {
  await client?.close();
});

describe("PostgreSQL migrations (baseline + forward CR-007)", () => {
  it("applies all journaled tables/columns and rolls them back cleanly in a dedicated test database", async () => {
    const journal = JSON.parse(await readFile(journalPath, "utf8")) as {
      dialect?: string;
      entries?: Array<{ tag?: string }>;
    };
    expect(journal.dialect).toBe("postgresql");
    expect(journal.entries).toHaveLength(4);

    const files = await readdir(migrationDirectory);
    for (const entry of journal.entries ?? []) {
      const migrationTag = entry.tag;
      expect(migrationTag).toMatch(/^\d{14}_[a-z0-9_]+$/);
      expect(files).toEqual(
        expect.arrayContaining([`${migrationTag}.sql`, `${migrationTag}.down.sql`]),
      );
    }
    expect(databaseUrl, "DATABASE_URL must point to a disposable database named for TASK-006").toBeTruthy();
    expect(new URL(databaseUrl!).pathname).toMatch(/task006/i);
    expect(client).toBeDefined();

    await client!.pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await client!.pool.query('DROP SCHEMA IF EXISTS "drizzle" CASCADE');
    await migrate(client!.db, { migrationsFolder: migrationDirectory });

    const tables = await client!.pool.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name",
    );
    expect(tables.rows.map(({ table_name }) => table_name)).toEqual(
      expect.arrayContaining([
        "users",
        "profiles",
        "devices",
        "titles",
        "collections",
        "collection_items",
        "media_assets",
        "streaming_providers",
        "playback_sessions",
        "plans",
        "subscriptions",
        "payment_transactions",
        "entitlements",
        "audit_events",
        "security_policies",
        "experience_navigation",
        "experience_appearance",
      ]),
    );

    const expCols = await client!.pool.query<{ column_name: string }>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'experience_configs'",
    );
    expect(expCols.rows.map(({ column_name }) => column_name)).toEqual(
      expect.arrayContaining(["page_slug", "version"]),
    );

    const navCols = await client!.pool.query<{ column_name: string }>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'experience_navigation'",
    );
    expect(navCols.rows.map(({ column_name }) => column_name)).toEqual(
      expect.arrayContaining(["header_json"]),
    );

    const appCols = await client!.pool.query<{ column_name: string }>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'experience_appearance'",
    );
    expect(appCols.rows.map(({ column_name }) => column_name)).toEqual(
      expect.arrayContaining(["footer_json"]),
    );

    const titleCols = await client!.pool.query<{ column_name: string }>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'titles'",
    );
    expect(titleCols.rows.map(({ column_name }) => column_name)).toEqual(
      expect.arrayContaining(["genres", "cast_crew", "related_title_ids"]),
    );

    for (let i = 0; i < (journal.entries?.length ?? 0); i += 1) {
      execFileSync(process.execPath, ["--experimental-strip-types", "src/db/rollback.ts"], {
        cwd: process.cwd(),
        env: process.env,
        stdio: "pipe",
      });
    }
    const remainingTables = await client!.pool.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
    );
    expect(remainingTables.rows[0]?.count).toBe("0");
    const appliedMigrations = await client!.pool.query<{ count: string }>(
      'SELECT count(*)::text AS count FROM "drizzle"."__drizzle_migrations"',
    );
    expect(appliedMigrations.rows[0]?.count).toBe("0");
  });
});
