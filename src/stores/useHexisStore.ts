import { create } from "zustand";
import { emit } from "@tauri-apps/api/event";
import { addDays, todayLocal } from "../lib/dates";
import { openTauriDb } from "../lib/db/client";
import { createEntriesRepo, type EntriesRepo } from "../lib/db/entriesRepo";
import { createHabitsRepo, type HabitPatch, type HabitsRepo, type NewHabit } from "../lib/db/habitsRepo";
import { runMigrations } from "../lib/db/migrations";
import { MAX_ENTRY_CONTENT_LENGTH, parseQuickInput } from "../lib/parser";
import type { CollectionType, Entry, EntryNode, Habit, HabitWithStatus } from "../types/models";

export interface StatsPayload {
  done: number;
  total: number;
}

export interface HexisDeps {
  entries: EntriesRepo;
  habits: HabitsRepo;
  /** Local date 'YYYY-MM-DD' for "today". */
  today: () => string;
  /** Broadcast Today's progress to the pill window. */
  emitStats: (stats: StatsPayload) => void | Promise<void>;
}

export interface HexisState {
  ready: boolean;
  collection: CollectionType;
  date: string;
  tree: EntryNode[];
  habits: HabitWithStatus[];
  /** All active habits in display order, regardless of weekday schedule (Habit Manager). */
  allHabits: Habit[];
  /** Subtree removed by the last delete, kept for undo. */
  lastDeleted: Entry[] | null;
  /** Habit IDs removed by the last habit delete, kept for undo. */
  lastDeletedHabits: string[] | null;

  init(): Promise<void>;
  refresh(): Promise<void>;
  setView(collection: CollectionType, date?: string): Promise<void>;
  shiftDate(days: number): Promise<void>;
  addEntry(input: string, parentId?: string | null): Promise<Entry | null>;
  toggleDone(id: string): Promise<void>;
  toggleDoing(id: string): Promise<void>;
  editContent(id: string, content: string): Promise<void>;
  cycleEntryType(id: string, dir: 1 | -1): Promise<void>;
  toggleEntryType(id: string, target: "priority" | "inspiration"): Promise<void>;
  setCollapsed(id: string, collapsed: boolean): Promise<void>;
  deleteEntry(id: string): Promise<void>;
  undoDelete(): Promise<void>;
  indent(id: string): Promise<void>;
  outdent(id: string): Promise<void>;
  reorder(id: string, prevId: string | null, nextId: string | null): Promise<void>;
  moveEntry(id: string, parentId: string | null, prevId: string | null, nextId: string | null): Promise<void>;
  migrate(id: string, targetDate: string): Promise<void>;
  unmigrate(id: string): Promise<void>;
  toggleHabit(id: string): Promise<void>;
  createHabit(input: NewHabit): Promise<Habit>;
  updateHabit(id: string, patch: HabitPatch): Promise<void>;
  archiveHabit(id: string): Promise<void>;
  deleteHabits(ids: string[]): Promise<void>;
  undoDeleteHabits(): Promise<void>;
  updateHabitsFrequency(ids: string[], frequencyMask: number): Promise<void>;
  reorderHabit(id: string, dir: -1 | 1): Promise<void>;
}

/** Inbox and Future entries are undated (or month-dated); only Daily uses `date`. */
function viewKey(collection: CollectionType, date: string): string | null {
  return collection === "daily" ? date : null;
}

export function createHexisStore(loadDeps: () => Promise<HexisDeps>) {
  let deps: HexisDeps | null = null;
  let initPromise: Promise<void> | null = null;
  const need = (): HexisDeps => {
    if (!deps) throw new Error("Hexis store used before init()");
    return deps;
  };

  return create<HexisState>()((set, get) => {
    /** Reload the visible view, then publish Today's progress. */
    const sync = async () => {
      const d = need();
      const { collection, date } = get();
      const todayStr = d.today();
      const [tree, habits, allHabits, stats] = await Promise.all([
        d.entries.tree(collection, viewKey(collection, date), todayStr),
        d.habits.listForDate(date),
        d.habits.listAllActive(),
        d.entries.taskStats(todayStr, true),
      ]);
      set({ tree, habits, allHabits });
      await d.emitStats(stats);
    };
    const mutate = (fn: (d: HexisDeps) => Promise<unknown>) => async () => {
      await fn(need());
      await sync();
    };

    return {
      ready: false,
      collection: "daily",
      date: todayLocal(),
      tree: [],
      habits: [],
      allHabits: [],
      lastDeleted: null,
      lastDeletedHabits: null,

      init() {
        if (get().ready) return Promise.resolve();
        if (!initPromise) {
          initPromise = (async () => {
            try {
              deps = await loadDeps();
              set({ date: deps.today() });
              await sync();
              set({ ready: true });
            } finally {
              initPromise = null;
            }
          })();
        }
        return initPromise;
      },

      refresh: () => sync(),

      async setView(collection, date) {
        set({ collection, date: date ?? get().date });
        await sync();
      },

      async shiftDate(days) {
        set({ date: addDays(get().date, days) });
        await sync();
      },

      async addEntry(input, parentId = null) {
        const parsed = parseQuickInput(input);
        const content = parsed.content.slice(0, MAX_ENTRY_CONTENT_LENGTH);
        if (!content) return null;
        const { collection, date } = get();
        const created = await need().entries.create({
          ...parsed,
          content,
          collection,
          log_date: viewKey(collection, date),
          parent_id: parentId,
        });
        await sync();
        return created;
      },

      async toggleDone(id) {
        await mutate(async (d) => {
          const e = await d.entries.get(id);
          if (e && (e.status === "open" || e.status === "doing" || e.status === "done")) {
            const next = e.status === "done" ? "open" : "done";
            const todayStr = d.today();
            const stampDate = next === "done" && get().date === todayStr ? todayStr : undefined;
            await d.entries.update(id, { status: next, stampDate });
          }
        })();
      },

      async toggleDoing(id) {
        await mutate(async (d) => {
          const e = await d.entries.get(id);
          if (!e || (e.entry_type !== "task" && e.entry_type !== "priority")) return;
          if (e.status === "open" || e.status === "doing") {
            await d.entries.update(id, { status: e.status === "doing" ? "open" : "doing" });
          }
        })();
      },

      editContent: (id, content) => {
        const text = content.trim().slice(0, MAX_ENTRY_CONTENT_LENGTH);
        return text ? mutate((d) => d.entries.update(id, { content: text }))() : Promise.resolve();
      },

      async cycleEntryType(id, dir) {
        const order = ["task", "priority", "inspiration", "event", "note"] as const;
        await mutate(async (d) => {
          const e = await d.entries.get(id);
          if (!e || (e.status !== "open" && e.status !== "doing")) return;
          const next = order[(order.indexOf(e.entry_type) + dir + order.length) % order.length];
          const resetDoing = e.status === "doing" && next !== "task" && next !== "priority";
          await d.entries.update(id, resetDoing ? { entry_type: next, status: "open" } : { entry_type: next });
        })();
      },

      async toggleEntryType(id, target) {
        await mutate(async (d) => {
          const e = await d.entries.get(id);
          if (!e) return;
          const isUnresolved = e.status === "open" || e.status === "doing";
          if (!isUnresolved && !(target === "priority" && e.status === "done")) return;
          const nextType = e.entry_type === target ? "task" : target;
          const resetDoing = e.status === "doing" && nextType !== "task" && nextType !== "priority";
          await d.entries.update(id, resetDoing ? { entry_type: nextType, status: "open" } : { entry_type: nextType });
        })();
      },

      setCollapsed: (id, collapsed) => mutate((d) => d.entries.update(id, { is_collapsed: collapsed ? 1 : 0 }))(),

      async deleteEntry(id) {
        const snapshot = await need().entries.remove(id);
        set({ lastDeleted: snapshot, lastDeletedHabits: null });
        await sync();
      },

      async undoDelete() {
        const snapshot = get().lastDeleted;
        if (!snapshot) return;
        await need().entries.restore(snapshot);
        set({ lastDeleted: null });
        await sync();
      },

      indent: (id) => mutate((d) => d.entries.indent(id))(),
      outdent: (id) => mutate((d) => d.entries.outdent(id))(),
      reorder: (id, prevId, nextId) => mutate((d) => d.entries.reorder(id, prevId, nextId))(),
      moveEntry: (id, parentId, prevId, nextId) => mutate((d) => d.entries.move(id, parentId, prevId, nextId))(),
      migrate: (id, targetDate) => mutate((d) => d.entries.migrate(id, targetDate))(),
      unmigrate: (id) => mutate((d) => d.entries.unmigrate(id))(),
      toggleHabit: (id) => mutate((d) => d.habits.toggle(id, get().date))(),

      async createHabit(input) {
        const created = await need().habits.create(input);
        await sync();
        return created;
      },

      updateHabit: (id, patch) => mutate((d) => d.habits.update(id, patch))(),
      async archiveHabit(id) {
        await need().habits.archive(id);
        set({ lastDeletedHabits: [id], lastDeleted: null });
        await sync();
      },
      async deleteHabits(ids) {
        if (ids.length === 0) return;
        await need().habits.archiveMany(ids);
        set({ lastDeletedHabits: [...ids], lastDeleted: null });
        await sync();
      },
      async undoDeleteHabits() {
        const ids = get().lastDeletedHabits;
        if (!ids || ids.length === 0) return;
        await need().habits.unarchive(ids);
        set({ lastDeletedHabits: null });
        await sync();
      },
      updateHabitsFrequency: (ids, frequencyMask) =>
        ids.length > 0 ? mutate((d) => d.habits.updateFrequencyMany(ids, frequencyMask))() : Promise.resolve(),

      async reorderHabit(id, dir) {
        const all = get().allHabits;
        const i = all.findIndex((h) => h.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= all.length) return; // at an edge: no-op
        const swapped = [...all];
        [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
        const prevId = swapped[j - 1]?.id ?? null;
        const nextId = swapped[j + 1]?.id ?? null;
        await mutate((d) => d.habits.reorder(id, prevId, nextId))();
      },
    };
  });
}

async function loadTauriDeps(): Promise<HexisDeps> {
  const db = await openTauriDb();
  await runMigrations(db);
  return {
    entries: createEntriesRepo(db),
    habits: createHabitsRepo(db),
    today: () => todayLocal(),
    emitStats: (stats) => emit("stats:updated", stats).catch(() => undefined),
  };
}

export const useHexisStore = createHexisStore(loadTauriDeps);
