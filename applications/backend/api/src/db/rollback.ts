import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required to roll back a migration");
const databaseHost = new URL(databaseUrl).hostname.replace(/[\[\]]/g, "");
if (!["localhost", "127.0.0.1", "::1"].includes(databaseHost)) {
  throw new Error("Down migrations are restricted to local PostgreSQL databases");
}

const directory = path.resolve(process.cwd(), "migrations");
const journal = JSON.parse(await readFile(path.join(directory, "meta", "_journal.json"), "utf8")) as {
  entries: Array<{ tag: string; when: number }>;
};
const pool = new Pool({ connectionString: databaseUrl });
const connection = await pool.connect();

try {
  await connection.query("BEGIN");
  const applied = await connection.query<{ created_at: string }>(
    'SELECT created_at FROM "drizzle"."__drizzle_migrations" ORDER BY created_at DESC LIMIT 1',
  );
  const createdAt = applied.rows[0]?.created_at;
  if (!createdAt) throw new Error("No applied Drizzle migration was found");

  const migration = journal.entries.find(({ when }) => String(when) === createdAt);
  if (!migration) throw new Error("The latest applied migration is missing from the local journal");
  const rollbackFile = `${migration.tag}.down.sql`;
  if (!(await readdir(directory)).includes(rollbackFile)) throw new Error(`Missing ${rollbackFile}`);

  await connection.query(await readFile(path.join(directory, rollbackFile), "utf8"));
  await connection.query('DELETE FROM "drizzle"."__drizzle_migrations" WHERE created_at = $1', [createdAt]);
  await connection.query("COMMIT");
  process.stdout.write(`Rolled back ${migration.tag}\n`);
} catch (error) {
  await connection.query("ROLLBACK");
  throw error;
} finally {
  connection.release();
  await pool.end();
}
