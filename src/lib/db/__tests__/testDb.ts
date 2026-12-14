import { DatabaseSync } from "node:sqlite";
import { createDbClient, type DbClient, type SqlParam } from "../client";
import { runMigrations } from "../migrations";

/** In-memory SQLite (node:sqlite) behind the same DbClient used in the app. */
export function openMemoryDb(): { db: DbClient; raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON");
  const db = createDbClient({
    execute: async (sql, params) => {
      raw.prepare(sql).run(...(params as SqlParam[]));
    },
    select: async <T>(sql: string, params: SqlParam[]) =>
      raw.prepare(sql).all(...(params as SqlParam[])) as T[],
  });
  return { db, raw };
}

export async function openMigratedDb() {
  const handle = openMemoryDb();
  await runMigrations(handle.db);
  return handle;
}
