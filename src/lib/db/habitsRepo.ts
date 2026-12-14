import { appendOrder, needsRebalance, orderBetween } from "../entryTree";
import { computeStreak } from "../habitStreak";
import { weekdayBit } from "../dates";
import type { Habit, HabitWithStatus } from "../../types/models";
import { rebalanceRows, type DbClient } from "./client";

export interface NewHabit {
  name: string;
  icon?: string;
  frequency_mask?: number;
}

export interface HabitPatch {
  name?: string;
  icon?: string;
  frequency_mask?: number;
}

function assertMask(mask: number) {
  if (!Number.isInteger(mask) || mask < 1 || mask > 127) {
    throw new Error(`frequency_mask must be an integer in 1..127, got ${mask}`);
  }
}

export function createHabitsRepo(db: DbClient) {
  async function must(id: string, q: DbClient = db): Promise<Habit> {
    const rows = await q.select<Habit>("SELECT * FROM habits WHERE id = ?", [id]);
    if (!rows[0]) throw new Error(`Habit not found: ${id}`);
    return rows[0];
  }

  return {
    get: (id: string) => must(id),

    async create(input: NewHabit): Promise<Habit> {
      const name = input.name.trim();
      if (!name) throw new Error("Habit name is required");
      const mask = input.frequency_mask ?? 127;
      assertMask(mask);
      const existing = await db.select<{ sort_order: number }>("SELECT sort_order FROM habits");
      const id = crypto.randomUUID();
      await db.execute(
        "INSERT INTO habits (id, name, icon, frequency_mask, sort_order) VALUES (?, ?, ?, ?, ?)",
        [id, name, input.icon ?? "•", mask, appendOrder(existing.map((h) => h.sort_order))],
      );
      return must(id);
    },

    async update(id: string, patch: HabitPatch): Promise<Habit> {
      const sets: string[] = [];
      const params: (string | number)[] = [];
      if (patch.name !== undefined) {
        const name = patch.name.trim();
        if (!name) throw new Error("Habit name is required");
        sets.push("name = ?");
        params.push(name);
      }
      if (patch.icon !== undefined) {
        sets.push("icon = ?");
        params.push(patch.icon);
      }
      if (patch.frequency_mask !== undefined) {
        assertMask(patch.frequency_mask);
        sets.push("frequency_mask = ?");
        params.push(patch.frequency_mask);
      }
      if (sets.length > 0) await db.execute(`UPDATE habits SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
      return must(id);
    },

    async archive(id: string): Promise<void> {
      await must(id);
      await db.execute("UPDATE habits SET is_archived = 1 WHERE id = ?", [id]);
    },

    async archiveMany(ids: readonly string[]): Promise<void> {
      if (ids.length === 0) return;
      await db.transaction(async (tx) => {
        for (const id of ids) {
          await tx.execute("UPDATE habits SET is_archived = 1 WHERE id = ?", [id]);
        }
      });
    },

    async unarchive(ids: readonly string[]): Promise<void> {
      if (ids.length === 0) return;
      await db.transaction(async (tx) => {
        for (const id of ids) {
          await tx.execute("UPDATE habits SET is_archived = 0 WHERE id = ?", [id]);
        }
      });
    },

    async updateFrequencyMany(ids: readonly string[], frequencyMask: number): Promise<void> {
      assertMask(frequencyMask);
      if (ids.length === 0) return;
      await db.transaction(async (tx) => {
        for (const id of ids) {
          await tx.execute("UPDATE habits SET frequency_mask = ? WHERE id = ?", [frequencyMask, id]);
        }
      });
    },

    /** Move a habit between two others (either may be null for an open end). */
    reorder(id: string, prevId: string | null, nextId: string | null): Promise<void> {
      return db.transaction(async (tx) => {
        await must(id, tx);
        let prev = prevId ? await must(prevId, tx) : null;
        let next = nextId ? await must(nextId, tx) : null;
        if (prev && next && needsRebalance(prev.sort_order, next.sort_order)) {
          const all = await tx.select<Habit>("SELECT * FROM habits ORDER BY sort_order ASC, created_at ASC, id ASC");
          await rebalanceRows(tx, "habits", all);
          prev = await must(prev.id, tx);
          next = await must(next.id, tx);
        }
        await tx.execute("UPDATE habits SET sort_order = ? WHERE id = ?", [
          orderBetween(prev?.sort_order ?? null, next?.sort_order ?? null),
          id,
        ]);
      });
    },

    /** All active habits in display order, regardless of weekday schedule. */
    async listAllActive(): Promise<Habit[]> {
      return db.select<Habit>(
        `SELECT * FROM habits WHERE is_archived = 0 ORDER BY sort_order ASC, created_at ASC, id ASC`,
      );
    },

    /** Active habits scheduled on `date`, with completion on that date and streak as of it. */
    async listForDate(date: string): Promise<HabitWithStatus[]> {
      const habits = await db.select<Habit>(
        `SELECT * FROM habits WHERE is_archived = 0 AND (frequency_mask & ?) != 0
         ORDER BY sort_order ASC, created_at ASC`,
        [weekdayBit(date)],
      );
      if (habits.length === 0) return [];

      const logs = await db.select<{ habit_id: string; log_date: string }>(
        `SELECT habit_id, log_date FROM habit_logs WHERE log_date <= ?`,
        [date],
      );
      const byHabit = new Map<string, Set<string>>();
      for (const l of logs) {
        if (!byHabit.has(l.habit_id)) byHabit.set(l.habit_id, new Set());
        byHabit.get(l.habit_id)!.add(l.log_date);
      }

      return habits.map((h) => {
        const done = byHabit.get(h.id) ?? new Set<string>();
        return { ...h, completedToday: done.has(date), streak: computeStreak(h.frequency_mask, done, date) };
      });
    },

    /** Flip completion for (habit, date). Returns true if now completed. */
    toggle(habitId: string, date: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        await must(habitId, tx);
        const existing = await tx.select("SELECT 1 FROM habit_logs WHERE habit_id = ? AND log_date = ?", [habitId, date]);
        if (existing.length > 0) {
          await tx.execute("DELETE FROM habit_logs WHERE habit_id = ? AND log_date = ?", [habitId, date]);
          return false;
        }
        await tx.execute("INSERT INTO habit_logs (habit_id, log_date) VALUES (?, ?)", [habitId, date]);
        return true;
      });
    },
  };
}

export type HabitsRepo = ReturnType<typeof createHabitsRepo>;
