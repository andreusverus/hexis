import type { DbClient } from "./client";

interface Migration {
  version: number;
  statements: string[];
}

/** Append-only. Never edit a released migration; add a new version instead. */
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS entries (
        id                TEXT PRIMARY KEY,
        collection        TEXT NOT NULL DEFAULT 'daily'
                          CHECK (collection IN ('daily', 'inbox', 'future')),
        log_date          TEXT,
        parent_id         TEXT REFERENCES entries(id) ON DELETE CASCADE,
        sort_order        REAL NOT NULL DEFAULT 1000.0,
        entry_type        TEXT NOT NULL DEFAULT 'task'
                          CHECK (entry_type IN ('task', 'event', 'note')),
        status            TEXT NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open', 'done', 'migrated', 'scheduled')),
        is_priority       INTEGER NOT NULL DEFAULT 0 CHECK (is_priority IN (0, 1)),
        is_inspiration    INTEGER NOT NULL DEFAULT 0 CHECK (is_inspiration IN (0, 1)),
        is_collapsed      INTEGER NOT NULL DEFAULT 0 CHECK (is_collapsed IN (0, 1)),
        content           TEXT NOT NULL,
        origin_entry_id   TEXT REFERENCES entries(id) ON DELETE SET NULL,
        migrated_to_id    TEXT REFERENCES entries(id) ON DELETE SET NULL,
        created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        completed_at      TEXT
      )`,
      `CREATE INDEX IF NOT EXISTS idx_entries_daily
        ON entries (collection, log_date, parent_id, sort_order)`,
      `CREATE INDEX IF NOT EXISTS idx_entries_parent
        ON entries (parent_id, sort_order)`,
      `CREATE TABLE IF NOT EXISTS habits (
        id                TEXT PRIMARY KEY,
        name              TEXT NOT NULL,
        icon              TEXT NOT NULL DEFAULT '•',
        frequency_mask    INTEGER NOT NULL DEFAULT 127
                          CHECK (frequency_mask BETWEEN 1 AND 127),
        sort_order        REAL NOT NULL DEFAULT 1000.0,
        is_archived       INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
        created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`,
      `CREATE TABLE IF NOT EXISTS habit_logs (
        habit_id          TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
        log_date          TEXT NOT NULL,
        completed_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        PRIMARY KEY (habit_id, log_date)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_habit_logs_date
        ON habit_logs (log_date)`,
    ],
  },
  {
    version: 2,
    statements: [
      `DROP TABLE IF EXISTS entries_v2`,
      `CREATE TABLE entries_v2 (
        id                TEXT PRIMARY KEY,
        collection        TEXT NOT NULL DEFAULT 'daily'
                          CHECK (collection IN ('daily', 'inbox', 'future')),
        log_date          TEXT,
        parent_id         TEXT REFERENCES entries_v2(id) ON DELETE CASCADE,
        sort_order        REAL NOT NULL DEFAULT 1000.0,
        entry_type        TEXT NOT NULL DEFAULT 'task'
                          CHECK (entry_type IN ('task', 'priority', 'inspiration', 'event', 'note')),
        status            TEXT NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open', 'done', 'migrated', 'scheduled')),
        is_collapsed      INTEGER NOT NULL DEFAULT 0 CHECK (is_collapsed IN (0, 1)),
        content           TEXT NOT NULL,
        origin_entry_id   TEXT REFERENCES entries_v2(id) ON DELETE SET NULL,
        migrated_to_id    TEXT REFERENCES entries_v2(id) ON DELETE SET NULL,
        created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        completed_at      TEXT
      )`,
      `INSERT INTO entries_v2 (
        id, collection, log_date, parent_id, sort_order, entry_type, status,
        is_collapsed, content, origin_entry_id, migrated_to_id, created_at, updated_at, completed_at
      )
      SELECT
        id, collection, log_date, NULL, sort_order,
        CASE
          WHEN is_priority = 1 THEN 'priority'
          WHEN is_inspiration = 1 THEN 'inspiration'
          ELSE entry_type
        END,
        status, is_collapsed, content, NULL, NULL, created_at, updated_at, completed_at
      FROM entries`,
      `UPDATE entries_v2 SET
        parent_id       = (SELECT e.parent_id FROM entries e WHERE e.id = entries_v2.id),
        origin_entry_id = (SELECT e.origin_entry_id FROM entries e WHERE e.id = entries_v2.id),
        migrated_to_id  = (SELECT e.migrated_to_id FROM entries e WHERE e.id = entries_v2.id)`,
      `DELETE FROM entries`,
      `DROP TABLE entries`,
      `ALTER TABLE entries_v2 RENAME TO entries`,
      `CREATE INDEX IF NOT EXISTS idx_entries_daily
        ON entries (collection, log_date, parent_id, sort_order)`,
      `CREATE INDEX IF NOT EXISTS idx_entries_parent
        ON entries (parent_id, sort_order)`,
    ],
  },
  {
    version: 3,
    statements: [
      `DROP TABLE IF EXISTS entries_v3`,
      `CREATE TABLE entries_v3 (
        id                TEXT PRIMARY KEY,
        collection        TEXT NOT NULL DEFAULT 'daily'
                          CHECK (collection IN ('daily', 'inbox', 'future')),
        log_date          TEXT,
        parent_id         TEXT REFERENCES entries_v3(id) ON DELETE CASCADE,
        sort_order        REAL NOT NULL DEFAULT 1000.0,
        entry_type        TEXT NOT NULL DEFAULT 'task'
                          CHECK (entry_type IN ('task', 'priority', 'inspiration', 'event', 'note')),
        status            TEXT NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open', 'doing', 'done', 'migrated', 'scheduled')),
        is_collapsed      INTEGER NOT NULL DEFAULT 0 CHECK (is_collapsed IN (0, 1)),
        content           TEXT NOT NULL,
        origin_entry_id   TEXT REFERENCES entries_v3(id) ON DELETE SET NULL,
        migrated_to_id    TEXT REFERENCES entries_v3(id) ON DELETE SET NULL,
        created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        completed_at      TEXT
      )`,
      `INSERT INTO entries_v3 (
        id, collection, log_date, parent_id, sort_order, entry_type, status,
        is_collapsed, content, origin_entry_id, migrated_to_id, created_at, updated_at, completed_at
      )
      SELECT
        id, collection, log_date, NULL, sort_order, entry_type, status,
        is_collapsed, content, NULL, NULL, created_at, updated_at, completed_at
      FROM entries`,
      `UPDATE entries_v3 SET
        parent_id       = (SELECT e.parent_id FROM entries e WHERE e.id = entries_v3.id),
        origin_entry_id = (SELECT e.origin_entry_id FROM entries e WHERE e.id = entries_v3.id),
        migrated_to_id  = (SELECT e.migrated_to_id FROM entries e WHERE e.id = entries_v3.id)`,
      `DELETE FROM entries`,
      `DROP TABLE entries`,
      `ALTER TABLE entries_v3 RENAME TO entries`,
      `CREATE INDEX IF NOT EXISTS idx_entries_daily
        ON entries (collection, log_date, parent_id, sort_order)`,
      `CREATE INDEX IF NOT EXISTS idx_entries_parent
        ON entries (parent_id, sort_order)`,
    ],
  },
];

/** Apply pragmas, then every migration newer than the recorded version. */
export async function runMigrations(db: DbClient, migrations: Migration[] = MIGRATIONS): Promise<void> {
  await db.execute("PRAGMA journal_mode = WAL");
  await db.execute("PRAGMA foreign_keys = ON");
  await db.execute(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       version    INTEGER PRIMARY KEY,
       applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
     )`,
  );

  const rows = await db.select<{ v: number | null }>("SELECT MAX(version) AS v FROM schema_migrations");
  const current = rows[0]?.v ?? 0;

  for (const m of migrations.filter((m) => m.version > current).sort((a, b) => a.version - b.version)) {
    await db.transaction(async (tx) => {
      for (const sql of m.statements) await tx.execute(sql);
      await tx.execute("INSERT INTO schema_migrations (version) VALUES (?)", [m.version]);
    });
  }
}
