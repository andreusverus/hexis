# Data Model & SQLite Specification — Hexis

**Database Engine:** SQLite 3 (WAL mode, foreign keys enabled)  
**Database File:** `hexis.db` (stored in Tauri `app_data_dir`)

---

## 1. Entity Relationship Overview

1. **`entries`** — Unified table for all Bullet Journal items across `daily`, `inbox`, and `future` collections. Supports arbitrary multi-level nesting via `parent_id`, fractional ordering via `sort_order`, full Ryder Carroll types/states/signifiers, and migration lineage via `origin_entry_id`.
2. **`habits`** — Habit definitions with custom weekday frequency stored as a compact 7-bit integer bitmask (default `127` = daily).
3. **`habit_logs`** — Binary completion records keyed by `(habit_id, log_date)`.

User preferences (edge side, monitor, vertical offset, pin state, hotkey) are stored separately in `settings.json` via `tauri-plugin-store`.

---

## 2. SQLite Schema DDL (`v3`)

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- 1. Bullet Journal Entries (Daily Log, Inbox, Future Log)
CREATE TABLE IF NOT EXISTS entries (
  id                TEXT PRIMARY KEY,              -- UUID v4 or ULID
  collection        TEXT NOT NULL DEFAULT 'daily'
                    CHECK (collection IN ('daily', 'inbox', 'future')),
  log_date          TEXT,                          -- 'YYYY-MM-DD' for daily; 'YYYY-MM' or NULL for future; NULL for inbox
  parent_id         TEXT REFERENCES entries(id) ON DELETE CASCADE,
  sort_order        REAL NOT NULL DEFAULT 1000.0,  -- Fractional index for O(1) drag/drop & nesting reorder

  entry_type        TEXT NOT NULL DEFAULT 'task'
                    CHECK (entry_type IN ('task', 'priority', 'inspiration', 'event', 'note')),
  status            TEXT NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open', 'doing', 'done', 'migrated', 'scheduled')),

  is_collapsed      INTEGER NOT NULL DEFAULT 0 CHECK (is_collapsed IN (0, 1)),    -- Collapse nested children

  content           TEXT NOT NULL,

  origin_entry_id   TEXT REFERENCES entries(id) ON DELETE SET NULL,  -- Source item when migrated/scheduled
  migrated_to_id    TEXT REFERENCES entries(id) ON DELETE SET NULL,  -- Target item created on migration

  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  completed_at      TEXT
);

CREATE INDEX IF NOT EXISTS idx_entries_daily
  ON entries (collection, log_date, parent_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_entries_parent
  ON entries (parent_id, sort_order);

-- 2. Habits (Custom Frequency Bitmask, Default Daily)
CREATE TABLE IF NOT EXISTS habits (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  icon              TEXT NOT NULL DEFAULT '•',     -- Single emoji or Lucide icon key
  frequency_mask    INTEGER NOT NULL DEFAULT 127   -- 7-bit mask: Sun=1, Mon=2, Tue=4, Wed=8, Thu=16, Fri=32, Sat=64 (127=Daily)
                    CHECK (frequency_mask BETWEEN 1 AND 127),
  sort_order        REAL NOT NULL DEFAULT 1000.0,
  is_archived       INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 3. Habit Completions (Binary per Date)
CREATE TABLE IF NOT EXISTS habit_logs (
  habit_id          TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  log_date          TEXT NOT NULL,                 -- 'YYYY-MM-DD' local date
  completed_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (habit_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_habit_logs_date
  ON habit_logs (log_date);
```

---

## 3. Weekday Bitmask Convention (Habits)

JavaScript `Date.prototype.getDay()` returns `0` (Sunday) through `6` (Saturday). Bit value is `1 << dayIndex`:

| Day | `getDay()` | Bit Value | Binary |
| :--- | :---: | :---: | :---: |
| Sunday | `0` | `1` | `0000001` |
| Monday | `1` | `2` | `0000010` |
| Tuesday | `2` | `4` | `0000100` |
| Wednesday | `3` | `8` | `0001000` |
| Thursday | `4` | `16` | `0010000` |
| Friday | `5` | `32` | `0100000` |
| Saturday | `6` | `64` | `1000000` |

- **Daily (default):** `127` (`1+2+4+8+16+32+64`)
- **Weekdays (Mon–Fri):** `62` (`2+4+8+16+32`)
- **Mon / Wed / Fri:** `42` (`2+8+32`)
- **SQLite Filter for Date's Weekday Bit (`?bit`):**
  ```sql
  SELECT * FROM habits
  WHERE is_archived = 0
    AND (frequency_mask & ?) != 0
  ORDER BY sort_order ASC;
  ```

### Streak Calculation Rule (Custom-Frequency Aware)
- A habit's streak counts consecutive **scheduled days** completed going backwards from `today` (or `yesterday` if `today` is scheduled and not yet checked off).
- Unscheduled days (where `(frequency_mask & dayBit) == 0`) are skipped and **do not break the streak**.

---

## 4. Core Query & Transaction Patterns

### 4.1 Fetch Daily Log Tree (Virtual Rollover)
Load entries for a given `log_date` in a single flat query, then assemble the recursive tree in TypeScript (`O(n)` via `Map<id, EntryNode>`):

- **Today (`log_date = today`):** Returns all rows with `log_date = today` plus a recursive CTE of unresolved `task` / `priority` entries (`status IN ('open', 'doing')` and `log_date < today`) and their descendants (no row duplication).
- **Past date (`log_date < today`):** Returns rows with `log_date = date` excluding unresolved `task` / `priority` subtrees that rolled forward to Today.
- **Completing a rolled-over task on Today:** Atomically stamps `log_date = today` across the task and its descendants so it remains in Today's completed history.
- **Generalized reparenting (`move`):** Moves an entry under any `parent_id` (or `NULL` for root) between optional sibling neighbors with cycle protection and fractional `sort_order` rebalancing.

### 4.2 Manual Task Migration (`>`) Transaction
Migrating an open task from `source_id` to `target_date` (e.g., Today) runs atomically:

```sql
BEGIN TRANSACTION;

-- 1. Insert new open task on target date
INSERT INTO entries (
  id, collection, log_date, parent_id, sort_order,
  entry_type, status, is_priority, is_inspiration, content, origin_entry_id
)
SELECT
  ?new_id, 'daily', ?target_date, NULL,
  COALESCE((SELECT MAX(sort_order) + 1000.0 FROM entries WHERE collection = 'daily' AND log_date = ?target_date AND parent_id IS NULL), 1000.0),
  'task', 'open', is_priority, is_inspiration, content, id
FROM entries
WHERE id = ?source_id;

-- 2. Mark original entry as migrated (>)
UPDATE entries
SET status = 'migrated',
    migrated_to_id = ?new_id,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = ?source_id;

COMMIT;
```

### 4.3 Schedule to Future Log (`<`) Transaction
Identical pattern to Migration, except the new entry sets `collection = 'future'`, `log_date = ?target_month` (e.g., `'2027-01'` or `NULL`), and the original entry sets `status = 'scheduled'`.

### 4.4 Fractional Reordering (`sort_order`)
- Inserting at end of sibling group: `maxSortOrder + 1000.0`.
- Inserting between sibling `A` and sibling `B`: `(A.sort_order + B.sort_order) / 2.0`.
- If `Math.abs(B.sort_order - A.sort_order) < 0.0001`, rebalance all siblings under that `parent_id` to `1000, 2000, 3000...` inside a transaction.

### 4.5 Delete with Undo
- For instant 5-second Undo, keep a snapshot of the deleted subtree (`Entry[]`) in frontend memory before executing `DELETE FROM entries WHERE id = ?`.
- If the user clicks **Undo**, re-insert the snapshot rows (parents before children) inside a single transaction.

---

## 5. TypeScript Domain Interfaces (`src/types/models.ts`)

```ts
export type CollectionType = 'daily';
export type EntryType = 'task' | 'priority' | 'inspiration' | 'event' | 'note';
export type EntryStatus = 'open' | 'doing' | 'done' | 'migrated';

export interface Entry {
  id: string;
  collection: CollectionType;
  log_date: string | null;       // 'YYYY-MM-DD' | 'YYYY-MM' | null
  parent_id: string | null;
  sort_order: number;
  entry_type: EntryType;
  status: EntryStatus;
  is_collapsed: 0 | 1;
  content: string;
  origin_entry_id: string | null;
  migrated_to_id: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface EntryNode extends Entry {
  children: EntryNode[];
}

export interface Habit {
  id: string;
  name: string;
  icon: string;
  frequency_mask: number;        // 1..127 (default 127)
  sort_order: number;
  is_archived: 0 | 1;
  created_at: string;
}

export interface HabitWithStatus extends Habit {
  completedToday: boolean;
  streak: number;
}

export interface PlacementSettings {
  edge: 'right' | 'left';
  monitorIndex: number;
  offsetYPercent: number;        // 0..100 (default 50 = vertically centered)
  shortcut: string;              // default 'Alt+Q'
  autostart: boolean;
}
```
