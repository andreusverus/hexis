import { beforeEach, describe, expect, it } from "vitest";
import { createEntriesRepo, type EntriesRepo } from "../entriesRepo";
import type { DbClient } from "../client";
import { openMigratedDb } from "./testDb";

const D = "2026-12-14";
let db: DbClient;
let repo: EntriesRepo;

beforeEach(async () => {
  ({ db } = await openMigratedDb());
  repo = createEntriesRepo(db);
});

const add = (content: string, parent_id: string | null = null, log_date: string | null = D) =>
  repo.create({ log_date, content, parent_id });

async function order(parent: string | null = null) {
  const rows = await db.select<{ content: string }>(
    parent
      ? "SELECT content FROM entries WHERE parent_id = ? ORDER BY sort_order"
      : "SELECT content FROM entries WHERE parent_id IS NULL AND collection = 'daily' AND log_date = ? ORDER BY sort_order",
    [parent ?? D],
  );
  return rows.map((r) => r.content);
}

describe("create / get / update", () => {
  it("appends siblings 1000 apart with defaults", async () => {
    const a = await add("a");
    const b = await add("b");
    expect(a).toMatchObject({ collection: "daily", status: "open", entry_type: "task", sort_order: 1000 });
    expect(b.sort_order).toBe(2000);
  });

  it("sets and clears completed_at with status", async () => {
    const a = await add("a");
    const done = await repo.update(a.id, { status: "done" });
    expect(done.status).toBe("done");
    expect(done.completed_at).not.toBeNull();
    const reopened = await repo.update(a.id, { status: "open", content: "a2", entry_type: "priority" });
    expect(reopened).toMatchObject({ completed_at: null, content: "a2", entry_type: "priority" });
  });

  it("update with empty patch returns the entry unchanged", async () => {
    const a = await add("a");
    expect(await repo.update(a.id, {})).toEqual(a);
  });

  it("returns an assembled tree for a date and keeps other dates separate", async () => {
    const p = await add("p");
    await add("c", p.id);
    await repo.create({ log_date: "2026-12-15", content: "other day" });
    const tree = await repo.tree("daily", D);
    expect(tree).toHaveLength(1);
    expect(tree[0].children.map((c) => c.content)).toEqual(["c"]);
    const other = await repo.tree("daily", "2026-12-15");
    expect(other.map((n) => n.content)).toEqual(["other day"]);
  });
});

describe("reorder", () => {
  it("places between two siblings at the midpoint without touching others", async () => {
    const a = await add("a");
    const b = await add("b");
    const c = await add("c");
    await repo.reorder(c.id, a.id, b.id);
    expect((await repo.get(c.id))!.sort_order).toBe(1500);
    expect((await repo.get(a.id))!.sort_order).toBe(1000);
    expect((await repo.get(b.id))!.sort_order).toBe(2000);
    expect(await order()).toEqual(["a", "c", "b"]);
  });

  it("rebalances siblings when the gap is below 0.0001", async () => {
    const a = await add("a");
    const b = await add("b");
    const c = await add("c");
    await db.execute("UPDATE entries SET sort_order = 1000.00001 WHERE id = ?", [b.id]);
    await db.execute("UPDATE entries SET sort_order = 1000.00002 WHERE id = ?", [c.id]);
    const d = await add("d");
    await repo.reorder(d.id, b.id, c.id);
    expect(await order()).toEqual(["a", "b", "d", "c"]);
    const orders = await db.select<{ sort_order: number }>(
      "SELECT sort_order FROM entries WHERE log_date = ? ORDER BY sort_order",
      [D],
    );
    const gaps = orders.map((o, i) => (i ? o.sort_order - orders[i - 1].sort_order : 1));
    expect(Math.min(...gaps)).toBeGreaterThan(0.0001);
    expect(a.id).toBeTruthy();
  });

  it("moves to the front when prev is null", async () => {
    const a = await add("a");
    const b = await add("b");
    await repo.reorder(b.id, null, a.id);
    expect(await order()).toEqual(["b", "a"]);
  });
});

describe("indent / outdent", () => {
  it("indents under the preceding sibling after its existing children", async () => {
    const a = await add("a");
    await add("a1", a.id);
    const b = await add("b");
    await repo.indent(b.id);
    expect((await repo.get(b.id))!.parent_id).toBe(a.id);
    expect(await order(a.id)).toEqual(["a1", "b"]);
  });

  it("is a no-op for the first sibling", async () => {
    const a = await add("a");
    await repo.indent(a.id);
    expect((await repo.get(a.id))!.parent_id).toBeNull();
  });

  it("outdents to sit right after the former parent", async () => {
    const a = await add("a");
    await add("z"); // sibling after a
    const child = await add("a1", a.id);
    await repo.outdent(child.id);
    expect((await repo.get(child.id))!.parent_id).toBeNull();
    expect(await order()).toEqual(["a", "a1", "z"]);
  });

  it("outdent of a root entry is a no-op", async () => {
    const a = await add("a");
    await repo.outdent(a.id);
    expect((await repo.get(a.id))!.parent_id).toBeNull();
  });

  it("supports multi-level nesting", async () => {
    const a = await add("a");
    const b = await add("b");
    const c = await add("c");
    await repo.indent(b.id);
    await repo.indent(c.id); // under b? c's previous sibling at root is a? no: a (b moved) -> under a after b
    const tree = await repo.tree("daily", D);
    expect(tree).toHaveLength(1);
    expect(tree[0].children.map((n) => n.content)).toEqual(["b", "c"]);
    await repo.indent(c.id); // now under b
    const tree2 = await repo.tree("daily", D);
    expect(tree2[0].children[0].children.map((n) => n.content)).toEqual(["c"]);
    expect(a.id).toBeTruthy();
  });

  it("indents any entry type under a visually pinned priority created later", async () => {
    const t = await add("regular");
    const n = await repo.create({ log_date: D, content: "note", entry_type: "note" });
    const p = await repo.create({ log_date: D, content: "prio", entry_type: "priority" });
    await repo.indent(t.id);
    await repo.indent(n.id);
    const tree = await repo.tree("daily", D);
    expect(tree).toHaveLength(1);
    expect(tree[0].id).toBe(p.id);
    expect(tree[0].children.map((c) => c.id)).toEqual([t.id, n.id]);
  });
});

describe("migrate (>)", () => {
  it("migrates an open task flat to the target date and marks the source", async () => {
    const src = await repo.create({ log_date: D, content: "task", entry_type: "priority" });
    const out = await repo.migrate(src.id, "2026-12-15");
    expect(out).toMatchObject({
      collection: "daily", log_date: "2026-12-15", parent_id: null, status: "open",
      origin_entry_id: src.id, content: "task", entry_type: "priority", sort_order: 1000,
    });
    expect(await repo.get(src.id)).toMatchObject({ status: "migrated", migrated_to_id: out.id });
  });

  it("appends after existing target-date entries", async () => {
    await add("existing", null, "2026-12-15");
    const src = await add("t");
    const out = await repo.migrate(src.id, "2026-12-15");
    expect(out.sort_order).toBe(2000);
  });

  it("carries nested children and grandchildren to the target date and marks open sources migrated", async () => {
    const p = await add("p");
    const child = await add("c", p.id);
    const grand = await repo.create({ log_date: D, parent_id: child.id, content: "g", entry_type: "note" });
    const out = await repo.migrate(p.id, "2026-12-15");
    expect(out.parent_id).toBeNull();
    expect(await repo.get(p.id)).toMatchObject({ status: "migrated", migrated_to_id: out.id });
    expect(await repo.get(child.id)).toMatchObject({ status: "migrated" });
    expect(await repo.get(grand.id)).toMatchObject({ status: "migrated" });

    const target = await repo.tree("daily", "2026-12-15");
    expect(target).toHaveLength(1);
    expect(target[0].id).toBe(out.id);
    expect(target[0].children).toHaveLength(1);
    expect(target[0].children[0]).toMatchObject({ content: "c", origin_entry_id: child.id });
    expect(target[0].children[0].children[0]).toMatchObject({
      content: "g",
      entry_type: "note",
      origin_entry_id: grand.id,
    });
  });

  it("unmigrates a migrated subtree: removes target subtree and reopens source subtree", async () => {
    const p = await add("p");
    const child = await add("c", p.id);
    await repo.migrate(p.id, "2026-12-15");
    expect(await repo.tree("daily", "2026-12-15")).toHaveLength(1);

    await repo.unmigrate(p.id);
    expect(await repo.tree("daily", "2026-12-15")).toEqual([]);
    expect(await repo.get(p.id)).toMatchObject({ status: "open", migrated_to_id: null });
    expect(await repo.get(child.id)).toMatchObject({ status: "open", migrated_to_id: null });
  });

  it("rejects non-open or non-task sources and changes nothing", async () => {
    const note = await repo.create({ log_date: D, content: "n", entry_type: "note" });
    await expect(repo.migrate(note.id, "2026-12-15")).rejects.toThrow();
    const done = await add("d");
    await repo.update(done.id, { status: "done" });
    await expect(repo.migrate(done.id, "2026-12-15")).rejects.toThrow();
    const count = await db.select<{ n: number }>("SELECT COUNT(*) AS n FROM entries");
    expect(count[0].n).toBe(2);
  });

  it("rolls back the insert if marking the source fails", async () => {
    const src = await add("t");
    // Force the UPDATE to fail via a trigger.
    await db.execute(
      "CREATE TRIGGER boom BEFORE UPDATE OF status ON entries BEGIN SELECT RAISE(ABORT, 'boom'); END",
    );
    await expect(repo.migrate(src.id, "2026-12-15")).rejects.toThrow();
    const count = await db.select<{ n: number }>("SELECT COUNT(*) AS n FROM entries");
    expect(count[0].n).toBe(1);
  });
});

describe("remove / restore", () => {
  it("returns the subtree parents-first and cascades the delete", async () => {
    const p = await add("p");
    const c = await add("c", p.id);
    const g = await add("g", c.id);
    const snapshot = await repo.remove(p.id);
    expect(snapshot.map((e) => e.content)).toEqual(["p", "c", "g"]);
    expect(await repo.get(g.id)).toBeNull();
    expect((await db.select("SELECT * FROM entries"))).toHaveLength(0);
  });

  it("restores the exact subtree", async () => {
    const p = await add("p");
    const c = await add("c", p.id);
    await repo.update(c.id, { status: "done" });
    const before = await repo.tree("daily", D);
    const snapshot = await repo.remove(p.id);
    await repo.restore(snapshot);
    expect(await repo.tree("daily", D)).toEqual(before);
  });

  it("restores lineage links when the other end still exists", async () => {
    const src = await add("t");
    const moved = await repo.migrate(src.id, "2026-12-15");
    const snap = await repo.remove(moved.id);
    expect((await repo.get(src.id))!.migrated_to_id).toBeNull(); // FK set null
    await repo.restore(snap);
    expect((await repo.get(moved.id))!.origin_entry_id).toBe(src.id);
  });

  it("drops lineage links whose target was deleted meanwhile", async () => {
    const src = await add("t");
    const moved = await repo.migrate(src.id, "2026-12-15");
    const snap = await repo.remove(src.id);
    await repo.remove(moved.id);
    await repo.restore(snap);
    expect((await repo.get(src.id))!.migrated_to_id).toBeNull();
  });
});

describe("taskStats", () => {
  it("counts only open/done tasks on the date", async () => {
    await add("open1");
    const d1 = await add("done1");
    const d2 = await add("done2");
    const d3 = await add("done3");
    const mig = await add("mig");
    const pOpen = await repo.create({ log_date: D, content: "prioOpen", entry_type: "priority" });
    const pDone = await repo.create({ log_date: D, content: "prioDone", entry_type: "priority" });
    await repo.create({ log_date: D, content: "note", entry_type: "note" });
    await repo.create({ log_date: D, content: "event", entry_type: "event" });
    await repo.create({ log_date: D, content: "idea", entry_type: "inspiration" });
    await repo.update(d1.id, { status: "done" });
    await repo.update(d2.id, { status: "done" });
    await repo.update(d3.id, { status: "done" });
    await repo.update(pDone.id, { status: "done" });
    await repo.migrate(mig.id, "2026-12-15");
    expect(pOpen.entry_type).toBe("priority");
    expect(await repo.taskStats(D)).toEqual({ done: 4, total: 6 });
    expect(await repo.taskStats("2026-12-15")).toEqual({ done: 0, total: 1 });
  });

  it("returns zeros for an empty date", async () => {
    expect(await repo.taskStats("2030-01-01")).toEqual({ done: 0, total: 0 });
  });
});

describe("doing status, virtual rollover, and move", () => {
  it("transitions tasks between open, doing, and done with multiple doing tasks allowed", async () => {
    const a = await add("a");
    const b = await add("b");
    const aDoing = await repo.update(a.id, { status: "doing" });
    const bDoing = await repo.update(b.id, { status: "doing" });
    expect(aDoing).toMatchObject({ status: "doing", completed_at: null });
    expect(bDoing).toMatchObject({ status: "doing", completed_at: null });

    const aDone = await repo.update(a.id, { status: "done" });
    expect(aDone.status).toBe("done");
    expect(aDone.completed_at).not.toBeNull();
  });

  it("rolls unresolved tasks and their descendants onto Today and excludes them from past dates", async () => {
    const Y = "2026-12-13";
    const T = "2026-12-14";
    const openParent = await add("carry me", null, Y);
    await repo.create({ log_date: Y, parent_id: openParent.id, content: "child note", entry_type: "note" });
    const doingTask = await add("in progress", null, Y);
    await repo.update(doingTask.id, { status: "doing" });
    const doneTask = await add("finished yesterday", null, Y);
    await repo.update(doneTask.id, { status: "done" });
    await repo.create({ log_date: Y, content: "yesterday note", entry_type: "note" });
    await add("today task", null, T);

    const todayTree = await repo.tree("daily", T, T);
    expect(todayTree.map((n) => n.content)).toEqual(["carry me", "in progress", "today task"]);
    expect(todayTree[0].children.map((c) => c.content)).toEqual(["child note"]);

    const yesterdayTree = await repo.tree("daily", Y, T);
    expect(yesterdayTree.map((n) => n.content)).toEqual(["finished yesterday", "yesterday note"]);

    // Stats on Today include rolled-over open + doing tasks.
    expect(await repo.taskStats(T, true)).toEqual({ done: 0, total: 3 });

    // Completing a rolled-over task on Today stamps log_date = Today on the subtree.
    await repo.update(openParent.id, { status: "done", stampDate: T });
    expect((await repo.get(openParent.id))!.log_date).toBe(T);
    expect(await repo.taskStats(T, true)).toEqual({ done: 1, total: 3 });
    const tomorrowTree = await repo.tree("daily", "2026-12-15", "2026-12-15");
    expect(tomorrowTree.map((n) => n.content)).toEqual(["in progress", "today task"]);
  });

  it("moves entries across parents with cycle protection", async () => {
    const a = await add("a");
    const b = await add("b");
    const c = await add("c");

    await repo.move(c.id, a.id, null, null);
    expect((await repo.get(c.id))!.parent_id).toBe(a.id);

    // Reject moving parent under itself or its descendant.
    await expect(repo.move(a.id, a.id, null, null)).rejects.toThrow();
    await expect(repo.move(a.id, c.id, null, null)).rejects.toThrow();

    // Move c back to root between a and b.
    await repo.move(c.id, null, a.id, b.id);
    expect((await repo.get(c.id))!.parent_id).toBeNull();
    expect(await order()).toEqual(["a", "c", "b"]);
  });
});
