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
