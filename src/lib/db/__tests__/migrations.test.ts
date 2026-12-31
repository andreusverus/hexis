import { describe, expect, it } from "vitest";
import { createDbClient } from "../client";
import { MIGRATIONS, runMigrations } from "../migrations";
import { openMemoryDb } from "./testDb";

describe("runMigrations", () => {
  it("creates all v1 tables and records the version", async () => {
    const { db } = openMemoryDb();
    await runMigrations(db);
    const tables = await db.select<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    );
    const names = tables.map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(["entries", "habits", "habit_logs", "schema_migrations"]));
    const v = await db.select<{ v: number }>("SELECT MAX(version) AS v FROM schema_migrations");
    expect(v[0].v).toBe(MIGRATIONS[MIGRATIONS.length - 1].version);
  });

  it("is idempotent and preserves data on re-run", async () => {
    const { db } = openMemoryDb();
    await runMigrations(db);
    await db.execute("INSERT INTO habits (id, name) VALUES ('h1', 'Read')");
    await runMigrations(db);
    const rows = await db.select("SELECT * FROM habits");
    expect(rows).toHaveLength(1);
    const applied = await db.select("SELECT * FROM schema_migrations");
    expect(applied).toHaveLength(MIGRATIONS.length);
  });

  it("issues WAL and foreign_keys pragmas before any DDL", async () => {
    const seen: string[] = [];
    const { db: inner } = openMemoryDb();
    const db = createDbClient({
      execute: async (sql, params) => {
        seen.push(sql.trim().split(/\s+/).slice(0, 4).join(" "));
        await inner.execute(sql, params);
      },
      select: (sql, params) => inner.select(sql, params),
    });
    await runMigrations(db);
    expect(seen[0]).toBe("PRAGMA journal_mode = WAL");
    expect(seen[1]).toBe("PRAGMA foreign_keys = ON");
  });

  it("enforces foreign keys on the schema", async () => {
    const { db } = openMemoryDb();
    await runMigrations(db);
    await expect(
      db.execute("INSERT INTO habit_logs (habit_id, log_date) VALUES ('missing', '2026-12-14')"),
    ).rejects.toThrow();
  });

  it("rolls back a failed migration without recording it", async () => {
    const { db } = openMemoryDb();
    const bad = [{ version: 1, statements: ["CREATE TABLE t (id INTEGER)", "THIS IS NOT SQL"] }];
    await expect(runMigrations(db, bad)).rejects.toThrow();
    const t = await db.select("SELECT name FROM sqlite_master WHERE name = 't'");
    expect(t).toHaveLength(0);
    const applied = await db.select("SELECT * FROM schema_migrations");
    expect(applied).toHaveLength(0);
  });

  it("migrates v1 signifiers into v2 entry_type while preserving parent_id and lineage links with FK ON", async () => {
    const { db } = openMemoryDb();
    await runMigrations(db, [MIGRATIONS[0]]);
    await db.execute(
      `INSERT INTO entries (id, log_date, entry_type, is_priority, is_inspiration, content)
       VALUES ('p1', '2026-12-14', 'task', 1, 0, 'prio'),
              ('i1', '2026-12-14', 'note', 0, 1, 'idea')`,
    );
    await db.execute(
      `INSERT INTO entries (id, log_date, parent_id, entry_type, is_priority, is_inspiration, origin_entry_id, content)
       VALUES ('c1', '2026-12-14', 'p1', 'task', 0, 0, 'p1', 'child')`,
    );
    await db.execute("UPDATE entries SET migrated_to_id = 'c1' WHERE id = 'p1'");

    await runMigrations(db, MIGRATIONS);

    const rows = await db.select<{
      id: string;
      entry_type: string;
      parent_id: string | null;
      origin_entry_id: string | null;
      migrated_to_id: string | null;
    }>("SELECT id, entry_type, parent_id, origin_entry_id, migrated_to_id FROM entries ORDER BY id");
    expect(rows).toEqual([
      { id: "c1", entry_type: "task", parent_id: "p1", origin_entry_id: "p1", migrated_to_id: null },
      { id: "i1", entry_type: "inspiration", parent_id: null, origin_entry_id: null, migrated_to_id: null },
      { id: "p1", entry_type: "priority", parent_id: null, origin_entry_id: null, migrated_to_id: "c1" },
    ]);
  });

  it("migrates v2 entries to v3 allowing doing status while preserving rows and links", async () => {
    const { db } = openMemoryDb();
    await runMigrations(db, MIGRATIONS.slice(0, 2));
    await db.execute(
      `INSERT INTO entries (id, log_date, entry_type, status, content)
       VALUES ('p1', '2026-12-14', 'priority', 'open', 'prio')`,
    );
    await db.execute(
      `INSERT INTO entries (id, log_date, parent_id, entry_type, status, origin_entry_id, content)
       VALUES ('c1', '2026-12-14', 'p1', 'task', 'open', 'p1', 'child')`,
    );
    await db.execute("UPDATE entries SET migrated_to_id = 'c1' WHERE id = 'p1'");

    await runMigrations(db, MIGRATIONS);

    const v = await db.select<{ v: number }>("SELECT MAX(version) AS v FROM schema_migrations");
    expect(v[0].v).toBe(3);
    await db.execute("UPDATE entries SET status = 'doing' WHERE id = 'p1'");
    const rows = await db.select<{
      id: string;
      status: string;
      parent_id: string | null;
      origin_entry_id: string | null;
      migrated_to_id: string | null;
    }>("SELECT id, status, parent_id, origin_entry_id, migrated_to_id FROM entries ORDER BY id");
    expect(rows).toEqual([
      { id: "c1", status: "open", parent_id: "p1", origin_entry_id: "p1", migrated_to_id: null },
      { id: "p1", status: "doing", parent_id: null, origin_entry_id: null, migrated_to_id: "c1" },
    ]);
  });
});

describe("createDbClient transactions", () => {
  it("serializes concurrent callers behind an open transaction", async () => {
    const { db } = openMemoryDb();
    await db.execute("CREATE TABLE n (v INTEGER)");
    const order: string[] = [];
    const tx = db.transaction(async (t) => {
      await t.execute("INSERT INTO n VALUES (1)");
      await new Promise((r) => setTimeout(r, 10));
      order.push("tx");
    });
    const outside = db.select("SELECT * FROM n").then((rows) => {
      order.push("outside");
      return rows;
    });
    await tx;
    expect(await outside).toHaveLength(1);
    expect(order).toEqual(["tx", "outside"]);
  });
});
