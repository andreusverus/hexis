import { beforeEach, describe, expect, it } from "vitest";
import { createEntriesRepo } from "../../lib/db/entriesRepo";
import { createHabitsRepo } from "../../lib/db/habitsRepo";
import { openMigratedDb } from "../../lib/db/__tests__/testDb";
import { createHexisStore, type StatsPayload } from "../useHexisStore";

const TODAY = "2026-12-14";
let emitted: StatsPayload[];
let store: ReturnType<typeof createHexisStore>;

beforeEach(async () => {
  emitted = [];
  const { db } = await openMigratedDb();
  const deps = {
    entries: createEntriesRepo(db),
    habits: createHabitsRepo(db),
    today: () => TODAY,
    emitStats: (s: StatsPayload) => void emitted.push(s),
  };
  store = createHexisStore(async () => deps);
  await store.getState().init();
});

const s = () => store.getState();
const last = () => emitted[emitted.length - 1];

describe("init", () => {
  it("hydrates for today and emits initial stats", () => {
    expect(s()).toMatchObject({ ready: true, collection: "daily", date: TODAY, tree: [], habits: [] });
    expect(last()).toEqual({ done: 0, total: 0 });
  });

  it("throws if actions are used before init", async () => {
    const fresh = createHexisStore(async () => {
      throw new Error("unused");
    });
    await expect(fresh.getState().addEntry("x")).rejects.toThrow(/before init/);
  });

  it("coalesces concurrent init calls into one loadDeps execution", async () => {
    let calls = 0;
    const { db } = await openMigratedDb();
    const fresh = createHexisStore(async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 10));
      return {
        entries: createEntriesRepo(db),
        habits: createHabitsRepo(db),
        today: () => TODAY,
        emitStats: () => undefined,
      };
    });
    await Promise.all([fresh.getState().init(), fresh.getState().init()]);
    expect(calls).toBe(1);
    expect(fresh.getState().ready).toBe(true);
  });
});

describe("addEntry", () => {
  it("parses prefixes and updates the tree and stats", async () => {
    await s().addEntry("* Buy milk");
    await s().addEntry("o Standup");
    expect(s().tree.map((n) => [n.content, n.entry_type])).toEqual([
      ["Buy milk", "priority"],
      ["Standup", "event"],
    ]);
    expect(last()).toEqual({ done: 0, total: 1 });
  });

  it("ignores empty input without emitting", async () => {
    const before = emitted.length;
    await s().addEntry("  *  ");
    expect(s().tree).toEqual([]);
    expect(emitted.length).toBe(before);
  });

  it("adds nested children under a parent", async () => {
    await s().addEntry("parent");
    await s().addEntry("child", s().tree[0].id);
    expect(s().tree[0].children.map((c) => c.content)).toEqual(["child"]);
  });
});

describe("toggleDone and stats", () => {
  it("emits done/total for today's tasks", async () => {
    await s().addEntry("a");
    await s().addEntry("b");
    await s().addEntry("- note");
    await s().toggleDone(s().tree[0].id);
    expect(last()).toEqual({ done: 1, total: 2 });
    await s().toggleDone(s().tree[0].id);
    expect(last()).toEqual({ done: 0, total: 2 });
  });

  it("keeps reporting today's stats (including rolled-over tasks) while viewing another date", async () => {
    await s().addEntry("today task");
    await s().shiftDate(-1);
    await s().addEntry("- yesterday note");
    await s().addEntry("yesterday task");
    // Unresolved task from yesterday rolls over to Today, so yesterday shows only the note and Today total is 2.
    expect(s().tree.map((n) => n.content)).toEqual(["yesterday note"]);
    expect(last()).toEqual({ done: 0, total: 2 });
  });

  it("toggles doing status on tasks and moves entries across parents", async () => {
    await s().addEntry("a");
    await s().addEntry("b");
    const [a, b] = s().tree;
    await s().toggleDoing(a.id);
    expect(s().tree[0].status).toBe("doing");
    expect(last()).toEqual({ done: 0, total: 2 });

    await s().toggleDone(a.id);
    expect(s().tree[0].status).toBe("done");
    expect(last()).toEqual({ done: 1, total: 2 });

    await s().moveEntry(b.id, a.id, null, null);
    expect(s().tree).toHaveLength(1);
    expect(s().tree[0].children.map((c) => c.id)).toEqual([b.id]);
  });
});

describe("edit / delete / undo", () => {
  it("edits content and rejects blank edits", async () => {
    await s().addEntry("a");
    const id = s().tree[0].id;
    await s().editContent(id, "  b ");
    expect(s().tree[0].content).toBe("b");
    await s().editContent(id, "   ");
    expect(s().tree[0].content).toBe("b");
  });

  it("deletes a subtree and restores it with undo", async () => {
    await s().addEntry("p");
    await s().addEntry("c", s().tree[0].id);
    const before = s().tree;
    await s().deleteEntry(s().tree[0].id);
    expect(s().tree).toEqual([]);
    expect(last()).toEqual({ done: 0, total: 0 });
    await s().undoDelete();
    expect(s().tree).toEqual(before);
    expect(s().lastDeleted).toBeNull();
    expect(last()).toEqual({ done: 0, total: 2 });
  });

  it("undo with nothing deleted is a no-op", async () => {
    await s().undoDelete();
    expect(s().tree).toEqual([]);
  });
});

describe("nesting, migration", () => {
  it("indents and outdents", async () => {
    await s().addEntry("a");
    await s().addEntry("b");
    await s().indent(s().tree[1].id);
    expect(s().tree).toHaveLength(1);
    expect(s().tree[0].children[0].content).toBe("b");
    await s().outdent(s().tree[0].children[0].id);
    expect(s().tree.map((n) => n.content)).toEqual(["a", "b"]);
  });

  it("migrates an open task to tomorrow, marking the source", async () => {
    await s().addEntry("later");
    const id = s().tree[0].id;
    await s().migrate(id, "2026-12-15");
    expect(s().tree[0]).toMatchObject({ status: "migrated" });
    expect(last()).toEqual({ done: 0, total: 0 });
    await s().shiftDate(1);
    expect(s().tree.map((n) => n.content)).toEqual(["later"]);
  });

  it("clamps addEntry and editContent to MAX_ENTRY_CONTENT_LENGTH", async () => {
    const longText = "x".repeat(320);
    await s().addEntry(`* ${longText}`);
    expect(s().tree[0].content).toHaveLength(280);
    await s().editContent(s().tree[0].id, "y".repeat(320));
    expect(s().tree[0].content).toHaveLength(280);
  });

  it("cycles entry type and toggles priority/inspiration types", async () => {
    await s().addEntry("item");
    const id = s().tree[0].id;
    await s().cycleEntryType(id, 1);
    expect(s().tree[0].entry_type).toBe("priority");
    await s().cycleEntryType(id, 1);
    expect(s().tree[0].entry_type).toBe("inspiration");
    await s().cycleEntryType(id, 1);
    expect(s().tree[0].entry_type).toBe("event");
    await s().cycleEntryType(id, -1);
    expect(s().tree[0].entry_type).toBe("inspiration");
    await s().toggleEntryType(id, "priority");
    expect(s().tree[0].entry_type).toBe("priority");
    await s().toggleEntryType(id, "priority");
    expect(s().tree[0].entry_type).toBe("task");
    await s().toggleEntryType(id, "inspiration");
    expect(s().tree[0].entry_type).toBe("inspiration");
  });
});

describe("habits", () => {
  it("toggles a habit for the viewed date", async () => {
    const { db } = await openMigratedDb();
    const habits = createHabitsRepo(db);
    const h = await habits.create({ name: "Read" });
    const st = createHexisStore(async () => ({
      entries: createEntriesRepo(db),
      habits,
      today: () => TODAY,
      emitStats: () => undefined,
    }));
    await st.getState().init();
    expect(st.getState().habits[0]).toMatchObject({ id: h.id, completedToday: false });
    await st.getState().toggleHabit(h.id);
    expect(st.getState().habits[0]).toMatchObject({ completedToday: true, streak: 1 });
  });

  it("loads allHabits including habits unscheduled for the viewed date, but strip habits stay filtered", async () => {
    const weekend = await s().createHabit({ name: "Weekend", frequency_mask: 65 }); // Sun+Sat; TODAY is Monday
    expect(s().allHabits.map((h) => h.name)).toEqual(["Weekend"]);
    expect(s().habits).toEqual([]);
    await s().createHabit({ name: "Daily" });
    expect(s().allHabits.map((h) => h.name)).toEqual(["Weekend", "Daily"]);
    expect(s().habits.map((h) => h.name)).toEqual(["Daily"]);
    expect(weekend).toMatchObject({ name: "Weekend", frequency_mask: 65 });
  });

  it("updateHabit edits identity and frequency, refreshing strip visibility", async () => {
    const h = await s().createHabit({ name: "Weekend", frequency_mask: 65 });
    expect(s().habits).toEqual([]);
    await s().updateHabit(h.id, { name: "Everyday", icon: "E", frequency_mask: 127 });
    expect(s().allHabits[0]).toMatchObject({ name: "Everyday", icon: "E", frequency_mask: 127 });
    expect(s().habits.map((x) => x.name)).toEqual(["Everyday"]);
  });

  it("archiveHabit removes the habit from manager and strip state", async () => {
    const h = await s().createHabit({ name: "Read" });
    expect(s().habits).toHaveLength(1);
    await s().archiveHabit(h.id);
    expect(s().allHabits).toEqual([]);
    expect(s().habits).toEqual([]);
  });

  it("reorderHabit moves a habit up/down in allHabits and strip order, no-op at the edges", async () => {
    const a = await s().createHabit({ name: "a" });
    const b = await s().createHabit({ name: "b" });
    const c = await s().createHabit({ name: "c" });
    await s().reorderHabit(a.id, -1); // already first: no-op, must not throw
    expect(s().allHabits.map((h) => h.name)).toEqual(["a", "b", "c"]);
    await s().reorderHabit(c.id, -1);
    expect(s().allHabits.map((h) => h.name)).toEqual(["a", "c", "b"]);
    expect(s().habits.map((h) => h.name)).toEqual(["a", "c", "b"]);
    await s().reorderHabit(a.id, 1);
    expect(s().allHabits.map((h) => h.name)).toEqual(["c", "a", "b"]);
    expect(b.id).toBeTruthy();
  });

  it("deleteHabits removes selected habits and undoDeleteHabits restores them with history", async () => {
    const a = await s().createHabit({ name: "a" });
    const b = await s().createHabit({ name: "b" });
    await s().createHabit({ name: "c" });
    await s().toggleHabit(a.id);

    await s().deleteHabits([a.id, b.id]);
    expect(s().allHabits.map((h) => h.name)).toEqual(["c"]);
    expect(s().lastDeletedHabits).toEqual([a.id, b.id]);

    await s().undoDeleteHabits();
    expect(s().allHabits.map((h) => h.name)).toEqual(["a", "b", "c"]);
    expect(s().lastDeletedHabits).toBeNull();
    expect(s().habits.find((h) => h.id === a.id)).toMatchObject({ completedToday: true, streak: 1 });
  });

  it("updateHabitsFrequency updates schedule for multiple habits at once", async () => {
    const a = await s().createHabit({ name: "a" });
    const b = await s().createHabit({ name: "b" });
    await s().updateHabitsFrequency([a.id, b.id], 65); // Sun+Sat; TODAY is Monday
    expect(s().habits).toEqual([]);
    expect(s().allHabits.map((h) => h.frequency_mask)).toEqual([65, 65]);
  });

  it("rolls unresolved tasks from yesterday onto today and stamps today on completion", async () => {
    await s().shiftDate(-1);
    const openTask = await s().addEntry("yesterday open");
    const doneTask = await s().addEntry("yesterday done");
    await s().toggleDone(doneTask!.id);
    await s().addEntry("- yesterday note");
    expect(s().tree.map((n) => n.content)).toEqual(["yesterday done", "yesterday note"]);

    await s().setView("daily", TODAY);
    expect(s().tree.map((n) => n.content)).toEqual(["yesterday open"]);
    expect(last()).toEqual({ done: 0, total: 1 });

    await s().toggleDone(openTask!.id);
    expect(s().tree[0]).toMatchObject({ id: openTask!.id, status: "done", log_date: TODAY });
    expect(last()).toEqual({ done: 1, total: 1 });
  });
});
