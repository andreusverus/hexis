import { buildEntryTree, appendOrder, needsRebalance, orderBetween } from "../entryTree";
import type { CollectionType, Entry, EntryNode, EntryType } from "../../types/models";
import { rebalanceRows, type DbClient, type SqlParam } from "./client";

export interface NewEntry {
  collection?: CollectionType;
  log_date: string | null;
  parent_id?: string | null;
  entry_type?: EntryType;
  content: string;
}

export interface EntryPatch {
  content?: string;
  entry_type?: EntryType;
  status?: "open" | "doing" | "done";
  is_collapsed?: 0 | 1;
  /** When completing a rolled-over entry on Today, stamp log_date = stampDate across its subtree. */
  stampDate?: string;
}

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
const PATCH_COLUMNS = ["content", "entry_type", "is_collapsed"] as const;

const COLUMNS = [
  "id", "collection", "log_date", "parent_id", "sort_order", "entry_type", "status",
  "is_collapsed", "content", "origin_entry_id",
  "migrated_to_id", "created_at", "updated_at", "completed_at",
] as const;

export function createEntriesRepo(db: DbClient) {
  async function get(id: string, q: DbClient = db): Promise<Entry | null> {
    const rows = await q.select<Entry>("SELECT * FROM entries WHERE id = ?", [id]);
    return rows[0] ?? null;
  }

  async function must(id: string, q: DbClient): Promise<Entry> {
    const e = await get(id, q);
    if (!e) throw new Error(`Entry not found: ${id}`);
    return e;
  }

  /** Siblings sharing a parent (or the same collection/date root group), in display order. */
  function siblings(
    q: DbClient,
    parent_id: string | null,
    collection: CollectionType,
    log_date: string | null,
    includeRollover = false,
  ) {
    const order = "ORDER BY (entry_type = 'priority' AND status IN ('open', 'doing')) DESC, sort_order ASC, created_at ASC, id ASC";
    if (parent_id) {
      return q.select<Entry>(`SELECT * FROM entries WHERE parent_id = ? ${order}`, [parent_id]);
    }
    if (includeRollover && collection === "daily" && log_date) {
      return q.select<Entry>(
        `SELECT * FROM entries
         WHERE parent_id IS NULL AND collection = 'daily'
           AND (
             log_date = ?
             OR (log_date < ? AND entry_type IN ('task', 'priority') AND status IN ('open', 'doing'))
           )
         ${order}`,
        [log_date, log_date],
      );
    }
    return q.select<Entry>(
      `SELECT * FROM entries WHERE parent_id IS NULL AND collection = ? AND log_date IS ? ${order}`,
      [collection, log_date],
    );
  }

  /** Move `entry` under `parent_id` between two neighbours, rebalancing if the gap is too small. */
  async function place(
    q: DbClient,
    entry: Entry,
    parent_id: string | null,
    prevId: string | null,
    nextId: string | null,
  ) {
    let prev = prevId ? await must(prevId, q) : null;
    let next = nextId ? await must(nextId, q) : null;

    if (prev && next && needsRebalance(prev.sort_order, next.sort_order)) {
      const group = await siblings(q, parent_id, entry.collection, entry.log_date);
      await rebalanceRows(q, "entries", group);
      prev = await must(prev.id, q);
      next = await must(next.id, q);
    }

    await q.execute(`UPDATE entries SET parent_id = ?, sort_order = ?, updated_at = ${NOW} WHERE id = ?`, [
      parent_id,
      orderBetween(prev?.sort_order ?? null, next?.sort_order ?? null),
      entry.id,
    ]);
  }

  async function nextRootOrder(q: DbClient, collection: CollectionType, log_date: string | null) {
    const rows = await siblings(q, null, collection, log_date);
    return appendOrder(rows.map((r) => r.sort_order));
  }

  /** Collect an entry and all descendants, parents first. */
  function collectSubtree(q: DbClient, id: string): Promise<Entry[]> {
    return q.select<Entry>(
      `WITH RECURSIVE subtree(id, depth) AS (
         SELECT id, 0 FROM entries WHERE id = ?
         UNION ALL
         SELECT e.id, s.depth + 1 FROM entries e JOIN subtree s ON e.parent_id = s.id
       )
       SELECT e.* FROM entries e JOIN subtree s ON e.id = s.id ORDER BY s.depth ASC, e.sort_order ASC`,
      [id],
    );
  }

  async function carryOver(
    id: string,
    log_date: string,
    check: (e: Entry) => string | null,
  ): Promise<Entry> {
    return db.transaction(async (tx) => {
      const subtree = await collectSubtree(tx, id);
      const source = subtree[0];
      if (!source) throw new Error(`Entry not found: ${id}`);
      const problem = check(source);
      if (problem) throw new Error(problem);

      const idMap = new Map<string, string>();
      const rootOrder = await nextRootOrder(tx, "daily", log_date);
      let rootCreated: Entry | null = null;

      for (const item of subtree) {
        const newId = crypto.randomUUID();
        idMap.set(item.id, newId);
        const isRoot = item.id === source.id;
        const newParentId = isRoot ? null : (idMap.get(item.parent_id!) ?? null);
        const newSortOrder = isRoot ? rootOrder : item.sort_order;
        const newStatus = item.status === "done" ? "done" : "open";

        await tx.execute(
          `INSERT INTO entries (id, collection, log_date, parent_id, sort_order, entry_type, status,
                                is_collapsed, content, origin_entry_id, completed_at)
           VALUES (?, 'daily', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newId, log_date, newParentId, newSortOrder, item.entry_type, newStatus,
            item.is_collapsed, item.content, item.id, newStatus === "done" ? item.completed_at : null,
          ],
        );
        if (isRoot) rootCreated = await must(newId, tx);

        if (item.status === "open" || item.status === "doing") {
          await tx.execute(
            `UPDATE entries SET status = 'migrated', migrated_to_id = ?, updated_at = ${NOW} WHERE id = ?`,
            [newId, item.id],
          );
        }
      }
      return rootCreated!;
    });
  }

  return {
    get: (id: string) => get(id),

    async create(input: NewEntry): Promise<Entry> {
      const collection = input.collection ?? "daily";
      const parent_id = input.parent_id ?? null;
      const id = crypto.randomUUID();
      const group = await siblings(db, parent_id, collection, input.log_date, parent_id === null);
      await db.execute(
        `INSERT INTO entries (id, collection, log_date, parent_id, sort_order, entry_type, content)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          id, collection, input.log_date, parent_id, appendOrder(group.map((g) => g.sort_order)),
          input.entry_type ?? "task", input.content,
        ],
      );
      return must(id, db);
    },

    async tree(collection: CollectionType, log_date: string | null, today?: string): Promise<EntryNode[]> {
      let rows: Entry[];
      if (collection === "daily" && log_date && today && log_date === today) {
        rows = await db.select<Entry>(
          `WITH RECURSIVE rolled(id) AS (
             SELECT id FROM entries
             WHERE collection = 'daily' AND log_date < ?
               AND entry_type IN ('task', 'priority')
               AND status IN ('open', 'doing')
             UNION
             SELECT e.id FROM entries e JOIN rolled r ON e.parent_id = r.id
           )
           SELECT DISTINCT e.* FROM entries e
           WHERE (e.collection = 'daily' AND e.log_date = ?)
              OR e.id IN (SELECT id FROM rolled)
           ORDER BY e.sort_order ASC, e.created_at ASC`,
          [today, today],
        );
      } else if (collection === "daily" && log_date && today && log_date < today) {
        rows = await db.select<Entry>(
          `WITH RECURSIVE rolled(id) AS (
             SELECT id FROM entries
             WHERE collection = 'daily' AND log_date = ?
               AND entry_type IN ('task', 'priority')
               AND status IN ('open', 'doing')
             UNION
             SELECT e.id FROM entries e JOIN rolled r ON e.parent_id = r.id
           )
           SELECT e.* FROM entries e
           WHERE e.collection = 'daily' AND e.log_date = ?
             AND e.id NOT IN (SELECT id FROM rolled)
           ORDER BY e.sort_order ASC, e.created_at ASC`,
          [log_date, log_date],
        );
      } else {
        rows = await db.select<Entry>(
          `SELECT * FROM entries WHERE collection = ? AND log_date IS ?
           ORDER BY sort_order ASC, created_at ASC`,
          [collection, log_date],
        );
      }
      return buildEntryTree(rows);
    },

    async update(id: string, patch: EntryPatch): Promise<Entry> {
      const sets: string[] = [];
      const params: SqlParam[] = [];
      for (const col of PATCH_COLUMNS) {
        const v = patch[col];
        if (v !== undefined) {
          sets.push(`${col} = ?`);
          params.push(v);
        }
      }
      if (patch.status !== undefined) {
        sets.push("status = ?", `completed_at = ${patch.status === "done" ? NOW : "NULL"}`);
        params.push(patch.status);
      }
      if (sets.length === 0) return must(id, db);

      if (patch.status === "done" && patch.stampDate) {
        const stampDate = patch.stampDate;
        return db.transaction(async (tx) => {
          const current = await must(id, tx);
          if (current.log_date && current.log_date < stampDate) {
            const subtree = await collectSubtree(tx, id);
            for (const item of subtree) {
              await tx.execute(`UPDATE entries SET log_date = ?, updated_at = ${NOW} WHERE id = ?`, [
                stampDate,
                item.id,
              ]);
            }
          }
          await tx.execute(`UPDATE entries SET ${sets.join(", ")}, updated_at = ${NOW} WHERE id = ?`, [...params, id]);
          return must(id, tx);
        });
      }

      await db.execute(`UPDATE entries SET ${sets.join(", ")}, updated_at = ${NOW} WHERE id = ?`, [...params, id]);
      return must(id, db);
    },

    /** Delete an entry and its descendants; returns the subtree (parents first) for undo. */
    async remove(id: string): Promise<Entry[]> {
      return db.transaction(async (tx) => {
        const snapshot = await collectSubtree(tx, id);
        await tx.execute("DELETE FROM entries WHERE id = ?", [id]);
        return snapshot;
      });
    },

    /** Re-insert a snapshot from `remove` (must list parents before children). */
    async restore(snapshot: Entry[]): Promise<void> {
      await db.transaction(async (tx) => {
        const marks = COLUMNS.map(() => "?").join(", ");
        for (const e of snapshot) {
          const row = { ...e, origin_entry_id: null, migrated_to_id: null };
          await tx.execute(
            `INSERT INTO entries (${COLUMNS.join(", ")}) VALUES (${marks})`,
            COLUMNS.map((c) => row[c] as SqlParam),
          );
        }
        // Re-link lineage only where the referenced entry still exists.
        for (const e of snapshot) {
          if (!e.origin_entry_id && !e.migrated_to_id) continue;
          await tx.execute(
            `UPDATE entries SET
               origin_entry_id = (SELECT id FROM entries WHERE id = ?),
               migrated_to_id  = (SELECT id FROM entries WHERE id = ?)
             WHERE id = ?`,
            [e.origin_entry_id, e.migrated_to_id, e.id],
          );
        }
      });
    },

    /** Move `id` between two siblings (same parent). Pass null for an open end. */
    reorder(id: string, prevId: string | null, nextId: string | null): Promise<void> {
      return db.transaction(async (tx) => {
        const e = await must(id, tx);
        await place(tx, e, e.parent_id, prevId, nextId);
      });
    },

    /** Move `id` under `parentId` (null for root) between optional sibling neighbors, rejecting cycles. */
    move(id: string, parentId: string | null, prevId: string | null, nextId: string | null): Promise<void> {
      return db.transaction(async (tx) => {
        const e = await must(id, tx);
        if (parentId !== null) {
          if (parentId === id) throw new Error("Cannot move an entry into itself");
          const subtree = await collectSubtree(tx, id);
          if (subtree.some((n) => n.id === parentId)) {
            throw new Error("Cannot move an entry into its own descendant");
          }
        }
        await place(tx, e, parentId, prevId, nextId);
      });
    },

    /** Make `id` the last child of its preceding sibling. No-op for the first sibling. */
    indent(id: string): Promise<void> {
      return db.transaction(async (tx) => {
        const e = await must(id, tx);
        const group = await siblings(tx, e.parent_id, e.collection, e.log_date);
        const i = group.findIndex((s) => s.id === id);
        if (i <= 0) return;
        const newParent = group[i - 1];
        const kids = await siblings(tx, newParent.id, e.collection, e.log_date);
        await place(tx, e, newParent.id, kids.length ? kids[kids.length - 1].id : null, null);
      });
    },

    /** Make `id` the sibling right after its parent. No-op for root entries. */
    outdent(id: string): Promise<void> {
      return db.transaction(async (tx) => {
        const e = await must(id, tx);
        if (!e.parent_id) return;
        const parent = await must(e.parent_id, tx);
        const group = await siblings(tx, parent.parent_id, parent.collection, parent.log_date);
        const after = group[group.findIndex((s) => s.id === parent.id) + 1];
        await place(tx, e, parent.parent_id, parent.id, after?.id ?? null);
      });
    },

    /** Manual `>`: copy an unresolved task/priority (and its subtree) to `targetDate` and mark unresolved sources migrated. */
    migrate(id: string, targetDate: string): Promise<Entry> {
      return carryOver(id, targetDate, (e) =>
        (e.entry_type !== "task" && e.entry_type !== "priority") || (e.status !== "open" && e.status !== "doing")
          ? "Only unresolved tasks can be migrated"
          : null,
      );
    },

    /** Undo a migration: delete the target subtree and reopen migrated source items. */
    unmigrate(id: string): Promise<void> {
      return db.transaction(async (tx) => {
        const subtree = await collectSubtree(tx, id);
        const source = subtree[0];
        if (!source || source.status !== "migrated") return;
        if (source.migrated_to_id) {
          await tx.execute("DELETE FROM entries WHERE id = ?", [source.migrated_to_id]);
        }
        for (const item of subtree) {
          if (item.status === "migrated") {
            await tx.execute(
              `UPDATE entries SET status = 'open', migrated_to_id = NULL, updated_at = ${NOW} WHERE id = ?`,
              [item.id],
            );
          }
        }
      });
    },

    /** Done/total of tasks (and priorities) on a daily date (drives the pill progress). */
    async taskStats(date: string, includeRollover = false): Promise<{ done: number; total: number }> {
      if (includeRollover) {
        const rows = await db.select<{ done: number | null; total: number | null }>(
          `SELECT
             SUM(CASE WHEN log_date = ? AND status = 'done' THEN 1 ELSE 0 END) AS done,
             SUM(CASE WHEN (log_date = ? AND status = 'done')
                        OR (log_date <= ? AND status IN ('open', 'doing')) THEN 1 ELSE 0 END) AS total
           FROM entries
           WHERE collection = 'daily' AND entry_type IN ('task', 'priority')`,
          [date, date, date],
        );
        return { done: rows[0]?.done ?? 0, total: rows[0]?.total ?? 0 };
      }
      const rows = await db.select<{ done: number | null; total: number }>(
        `SELECT SUM(status = 'done') AS done, COUNT(*) AS total FROM entries
         WHERE collection = 'daily' AND log_date = ? AND entry_type IN ('task', 'priority')
           AND status IN ('open', 'doing', 'done')`,
        [date],
      );
      return { done: rows[0]?.done ?? 0, total: rows[0]?.total ?? 0 };
    },
  };
}

export type EntriesRepo = ReturnType<typeof createEntriesRepo>;
