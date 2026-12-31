# Design

## Context

See `proposal.md` for motivation and scope. Hexis runs a two-window Tauri v2 shell (`pill` + `drawer`) on Windows with a local SQLite database (`hexis.db`), Zustand store (`useHexisStore`), and recursive React entry tree (`EntryTree` / `EntryRow` / `InlineChildInput`).

## Goals / Non-Goals

**Goals:**
- Eliminate the two UI bugs at their root causes (Win32 non-client frame flush + drawer close transient-state reset).
- Add `'doing'` task status with minimal schema, store, and UI churn.
- Implement virtual rollover for unresolved tasks without duplicating SQLite rows or adding background timers.
- Replace broken WebView2 HTML5 drag-and-drop with reliable pointer-event reordering and reparenting using zero new dependencies.

**Non-Goals:**
- Time tracking, Pomodoro timers, or duration logging for `doing` tasks.
- Automatic migration of `note`, `event`, or `inspiration` entries (only `task` and `priority` roll forward).
- Dragging entries across different dates or dragging the Habits list.

## Decisions

### 1. Cold-boot Win32 border fix (`edge-drawer-window`)
- **Decision:** In `src-tauri/src/win32.rs::apply_tool_window_style`, call `SetWindowPos(hwnd, None, 0, 0, 0, 0, SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE)` after `SetWindowLongPtrW` changes `GWL_STYLE` and `GWL_EXSTYLE`. In `src-tauri/src/lib.rs`, apply `apply_tool_window_style` before calling `drawer.show()` during setup (and re-apply after `show()` to cover DWM cold initialization).
- **Alternative:** Delaying `drawer.show()` until first open. Rejected because pre-warming WebView2 keeps the first `Alt+Q` under 200ms; flushing `SWP_FRAMECHANGED` removes the stale OS border while keeping pre-warm intact.

### 2. Transient inline-state cleanup (`rapid-log-ui`)
- **Decision:** Listen for `drawer:close` (and `drawer:open`) in `EntryTree` to clear `addingChildForId` and `activePopover`, and in `EntryRow` to cancel active `editing` without committing partial edits. `InlineChildInput` also closes cleanly if unmounted via parent state.
- **Alternative:** Auto-saving unfinished nested drafts on blur/close. Rejected because accidental stray fragments clutter the Daily Log when the user clicks away mid-thought.

### 3. `doing` status (`sqlite-persistence`, `journal-entries`, `rapid-log-ui`)
- **Decision:** Add append-only SQLite migration `v3` recreating `entries` (same safe table-rebuild pattern as `v2`) with `CHECK (status IN ('open', 'doing', 'done', 'migrated', 'scheduled'))`.
- **Transitions & interactions:**
  - `toggleDone(id)`: `'open' | 'doing' -> 'done'`; `'done' -> 'open'`.
  - `toggleDoing(id)`: `'open' -> 'doing'`; `'doing' -> 'open'`; no-op on `'done' | 'migrated'` or non-task/priority entries.
  - Multiple tasks may be `'doing'` simultaneously.
  - Visuals: Electric Blue (`#2E7CF6`) active glyph (`▶` or filled play/progress mark) and subtle Electric Blue left accent/tint while staying within the 60-30-10 palette. Triggered by `W` hotkey on a focused task/priority row or a compact hover/focus micro-action button.
  - Priority pinning: open AND doing `priority` items pin to the top of their sibling list (`entry_type = 'priority' AND status IN ('open', 'doing')`).

### 4. Virtual Rollover for unresolved tasks (`journal-entries`, `sqlite-persistence`)
- **Decision:** Keep a single SQLite row per task (no daily duplication).
  - **Viewing Today (`date === today`):** Load all rows where `log_date = today`, PLUS all unresolved tasks (`entry_type IN ('task', 'priority') AND status IN ('open', 'doing') AND log_date < today`) and their descendants (so nested notes/subtasks travel with their unresolved parent task!).
  - **Viewing a Past Date (`date < today`):** Load rows where `log_date = date` EXCLUDING unresolved tasks that have rolled forward to Today (and their descendants) — i.e., past dates show resolved tasks (`done`, `migrated`), notes, events, and inspiration logged on that day.
  - **Viewing a Future Date (`date > today`):** Load rows where `log_date = date` as today.
  - **Completing a rolled-over task on Today:** When `toggleDone` transitions a task with `log_date < today` to `'done'`, atomically update `log_date = today` on that task and its descendants (so it stays in Today's completed history and never vanishes into a past date). Unchecking it later keeps `log_date = today`.
  - **Task stats (`taskStats(today)`):** Count `status = 'done'` on `log_date = today`, and total = `(done on today) + (open/doing tasks with log_date <= today)`.
  - **Manual Move (`>`):** Remove `yesterdayOpenCount` banner from `EntryTree` and `useHexisStore`. Keep `Move (>)` on open/doing tasks strictly for scheduling forward (`minDate = today + 1`).
- **Alternative:** Physical auto-migration copying rows on midnight/boot. Rejected due to row bloat, chained `origin_entry_id` clutter, and fragile undo.

### 5. Pointer-event drag-and-drop (`journal-entries`, `rapid-log-ui`)
- **Decision:** Replace HTML5 `draggable`/`onDragStart`/`onDrop` with pointer events (`onPointerDown`, window `pointermove`/`pointerup`) initiated from the row (after a `4px` vertical/horizontal movement threshold, ignoring clicks on buttons/inputs/textareas).
  - **Drop zones per hovered row:**
    - Top 25% of row height → drop `before` target row (same parent as target).
    - Bottom 25% of row height → drop `after` target row (same parent as target).
    - Middle 50% of row height → drop `inside` target row (becomes last child of target, expanding target if collapsed).
  - **Cycle protection:** Reject dropping a node onto itself or any of its own descendants (`isDescendant` pure helper in `src/lib/entryReorder.ts`, plus a guard in `entriesRepo.move`).
  - **Repo API:** Add `entriesRepo.move(id, parentId, prevId, nextId)` reusing existing `place(...)` with fractional `sort_order` + rebalance. Keep `reorder`, `indent`, `outdent` delegating cleanly.
  - **Visual feedback:** Render a thin Electric Blue (`#2E7CF6`) `2px` drop line for `before`/`after` and an Electric Blue subtle outline/tint on the target row for `inside`, plus lowered opacity on the dragged row.

## Risks / Trade-offs

- **Nested children of rolled-over tasks:** If a task from 3 days ago has a `note` child (`log_date = 3 days ago`), querying only `entry_type IN ('task', 'priority')` would orphan its child note. → Mitigation: Use a recursive CTE in `entriesRepo.tree` to pull the entire subtree of any rolled-over root task, and update `log_date = today` on the subtree when its root is completed on Today.
- **Unchecking a rolled-over task completed Today:** Once stamped `log_date = today`, unchecking keeps it on Today rather than restoring its original creation date. → Acceptable trade-off; `created_at` still preserves original creation timestamp.
- **Pointer drag vs text click-to-edit:** Clicking entry text opens inline edit (`onClick`). → Mitigation: Only enter drag mode after `4px` pointer movement; cancel `click` suppression cleanly if dragged, and never start drag from interactive controls (`button`, `textarea`, `input`).
- **Windows DWM verification:** `SWP_FRAMECHANGED` and boot sequencing cannot be visually verified in headless tests. → Mitigation: Verify on Windows 10/11 cold boot after `pnpm tauri build`.

## Migration Plan

1. Append SQLite migration `v3` in `src/lib/db/migrations.ts` (runs automatically inside a transaction on app startup for existing `hexis.db` users; preserves all existing rows, foreign keys, and indexes).
2. Rollback: Down-migration is not needed for local desktop SQLite; if reverting to an earlier build, existing `'doing'` rows would need `UPDATE entries SET status = 'open' WHERE status = 'doing'`.
