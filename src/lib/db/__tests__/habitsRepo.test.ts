import { beforeEach, describe, expect, it } from "vitest";
import { createHabitsRepo, type HabitsRepo } from "../habitsRepo";
import type { DbClient } from "../client";
import { openMigratedDb } from "./testDb";

let db: DbClient;
let repo: HabitsRepo;

beforeEach(async () => {
  ({ db } = await openMigratedDb());
  repo = createHabitsRepo(db);
});

const MON = "2026-12-14";
const names = async (date: string) => (await repo.listForDate(date)).map((h) => h.name);

describe("create / update / archive", () => {
  it("creates with defaults and appends sort order", async () => {
    const a = await repo.create({ name: "  Read " });
    const b = await repo.create({ name: "Run", icon: "R", frequency_mask: 62 });
    expect(a).toMatchObject({ name: "Read", icon: "•", frequency_mask: 127, sort_order: 1000, is_archived: 0 });
    expect(b).toMatchObject({ icon: "R", frequency_mask: 62, sort_order: 2000 });
  });

  it("rejects blank names and out-of-range masks", async () => {
    await expect(repo.create({ name: "  " })).rejects.toThrow();
    await expect(repo.create({ name: "x", frequency_mask: 0 })).rejects.toThrow();
    await expect(repo.create({ name: "x", frequency_mask: 128 })).rejects.toThrow();
    const h = await repo.create({ name: "ok" });
    await expect(repo.update(h.id, { frequency_mask: 200 })).rejects.toThrow();
    await expect(repo.update(h.id, { name: "" })).rejects.toThrow();
  });

  it("updates fields", async () => {
    const h = await repo.create({ name: "a" });
    expect(await repo.update(h.id, { name: "b", icon: "B", frequency_mask: 65 })).toMatchObject({
      name: "b", icon: "B", frequency_mask: 65,
    });
    expect(await repo.update(h.id, {})).toMatchObject({ name: "b" });
  });

  it("excludes archived habits", async () => {
    const h = await repo.create({ name: "gone" });
    await repo.archive(h.id);
    expect(await names(MON)).toEqual([]);
    await expect(repo.archive("nope")).rejects.toThrow();
  });
});

describe("listAllActive", () => {
  it("returns all non-archived habits ordered by sort_order regardless of weekday", async () => {
    await repo.create({ name: "daily", frequency_mask: 127 });
    await repo.create({ name: "weekend", frequency_mask: 65 });
    const gone = await repo.create({ name: "gone" });
    await repo.archive(gone.id);
    expect((await repo.listAllActive()).map((h) => h.name)).toEqual(["daily", "weekend"]);
  });
});

describe("listForDate bitmask filtering", () => {
  it("returns only habits scheduled on the weekday", async () => {
    await repo.create({ name: "daily", frequency_mask: 127 });
    await repo.create({ name: "weekend", frequency_mask: 65 }); // Sun + Sat
    expect(await names(MON)).toEqual(["daily"]);
    expect(await names("2026-12-19")).toEqual(["daily", "weekend"]); // Saturday
    expect(await names("2026-12-13")).toEqual(["daily", "weekend"]); // Sunday
  });
});

describe("toggle and streak", () => {
  it("toggles completion on and off", async () => {
    const h = await repo.create({ name: "a" });
    expect(await repo.toggle(h.id, MON)).toBe(true);
    expect((await repo.listForDate(MON))[0]).toMatchObject({ completedToday: true, streak: 1 });
    expect(await repo.toggle(h.id, MON)).toBe(false);
    expect((await repo.listForDate(MON))[0]).toMatchObject({ completedToday: false, streak: 0 });
    await expect(repo.toggle("missing", MON)).rejects.toThrow();
  });

  it("hydrates streak across scheduled days, skipping unscheduled", async () => {
    const h = await repo.create({ name: "mwf", frequency_mask: 42 });
    for (const d of ["2026-12-14", "2026-12-16", "2026-12-18"]) await repo.toggle(h.id, d);
    // Saturday 19 is unscheduled, so the habit is not listed; check Friday.
    expect((await repo.listForDate("2026-12-18"))[0]).toMatchObject({ completedToday: true, streak: 3 });
  });

  it("keeps streak when today is pending and ignores future logs", async () => {
    const h = await repo.create({ name: "d" });
    for (const d of ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-20"]) await repo.toggle(h.id, d);
    expect((await repo.listForDate(MON))[0]).toMatchObject({ completedToday: false, streak: 3 });
  });

  it("cascades logs when a habit row is deleted", async () => {
    const h = await repo.create({ name: "d" });
    await repo.toggle(h.id, MON);
    await db.execute("DELETE FROM habits WHERE id = ?", [h.id]);
    expect(await db.select("SELECT * FROM habit_logs")).toHaveLength(0);
  });
});

describe("reorder", () => {
  it("moves between neighbours", async () => {
    const a = await repo.create({ name: "a" });
    const b = await repo.create({ name: "b" });
    const c = await repo.create({ name: "c" });
    await repo.reorder(c.id, a.id, b.id);
    expect(await names(MON)).toEqual(["a", "c", "b"]);
    await repo.reorder(c.id, null, a.id);
    expect(await names(MON)).toEqual(["c", "a", "b"]);
  });

  it("rebalances when the gap is too small", async () => {
    const a = await repo.create({ name: "a" });
    const b = await repo.create({ name: "b" });
    const c = await repo.create({ name: "c" });
    await db.execute("UPDATE habits SET sort_order = 1000.00001 WHERE id = ?", [b.id]);
    await db.execute("UPDATE habits SET sort_order = 1000.00002 WHERE id = ?", [c.id]);
    const d = await repo.create({ name: "d" });
    await repo.reorder(d.id, b.id, c.id);
    expect(await names(MON)).toEqual(["a", "b", "d", "c"]);
    expect(a.id).toBeTruthy();
  });
});

describe("bulk delete, undo, and frequency update", () => {
  it("archiveMany hides multiple habits and unarchive restores them with completion history", async () => {
    const a = await repo.create({ name: "a" });
    const b = await repo.create({ name: "b" });
    await repo.create({ name: "c" });
    await repo.toggle(a.id, MON);

    await repo.archiveMany([a.id, b.id]);
    expect((await repo.listAllActive()).map((h) => h.name)).toEqual(["c"]);

    await repo.unarchive([a.id, b.id]);
    expect((await repo.listAllActive()).map((h) => h.name)).toEqual(["a", "b", "c"]);
    const mon = await repo.listForDate(MON);
    expect(mon.find((h) => h.id === a.id)).toMatchObject({ completedToday: true, streak: 1 });
  });

  it("updateFrequencyMany updates schedule for selected habits and rejects invalid masks", async () => {
    const a = await repo.create({ name: "a" });
    const b = await repo.create({ name: "b" });
    await repo.updateFrequencyMany([a.id, b.id], 65); // Sun+Sat
    expect(await names(MON)).toEqual([]);
    expect(await names("2026-12-13")).toEqual(["a", "b"]); // Sunday
    await expect(repo.updateFrequencyMany([a.id], 0)).rejects.toThrow();
  });
});
