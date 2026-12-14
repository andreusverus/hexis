# Design: Phase 3 — Bullet Journal Rapid Log & Multi-Level Nesting

## Context

Phase 2 completed `entriesRepo` (SQLite CRUD, tree assembly, fractional `sort_order`, `indent`/`outdent`, `reorder`, atomic `migrate`/`schedule`, subtree snapshot `remove`/`restore`), `parseQuickInput`, and `useHexisStore`. `DrawerShell.tsx` currently renders an empty `<main>` body with a `HEXIS` header and an unconditional `window.addEventListener("keydown", ...)` handler that closes the drawer on `Escape`.

All UI tokens (`--bg-base`, `--bg-elevated`, `--border-subtle`, `--text-primary`, `--text-muted`, `--accent-blue`, `--accent-blue-soft`) are already defined in `src/styles/tokens.css`, and `Inter` / `JetBrains Mono` are bundled.

## Goals / Non-Goals

**Goals:**
- Build the Daily Rapid Log UI inside the `340px` drawer card with zero new npm dependencies.
- Keep all SQLite mutations routed through `useHexisStore` (no direct DB calls in React components).
- Keep pure helper logic (date header formatting, sibling reorder/drop neighbor resolution, daily task stats) in `src/lib/` covered by Vitest unit tests.
- Maintain strict `UI_DESIGN_HEXIS.md` 60-30-10 styling and keyboard-first flow.

**Non-Goals:**
- Habit Strip and Habit Manager (`Phase 4`).
- `CollectionTabs` (`Daily | Inbox | Future`) and `SettingsPanel` (`Phase 5`).
- Cross-parent drag-and-drop (Phase 3 scopes drag-and-drop to siblings within the same parent group; `Tab`/`Shift+Tab` handles changing nesting level).
- Full-text search, export, or notifications (v2 out of scope).

## Decisions

1. **Header integration & `Esc` precedence (`DrawerShell.tsx`):**
   - Add an optional `headerCenter?: ReactNode` prop to `DrawerShell` so `App.tsx` can mount `DateNav` in the `44px` header without coupling `DrawerShell` to store state.
   - Update `DrawerShell`'s `Escape` listener to check `if (event.defaultPrevented) return;` before calling `close_drawer`. Inline edit inputs and inline migrate/schedule popovers call `event.preventDefault()` on `Escape`, ensuring `Esc` cancels the active edit/popover first and only closes the drawer when nothing else consumed it.

2. **Quick-Input focus on `drawer:open`:**
   - `QuickInputBar` listens to Tauri's `drawer:open` event (matching `DrawerShell`) and calls `inputRef.current?.focus()` on the next animation frame so the cursor is live immediately when summoned via `Alt+Q` or pill click.
   - Live preview calls `parseQuickInput(value)` directly on every keystroke to render the active signifier badges (`*` in `#E8E2D5`, `!` in `#2E7CF6`) and type symbol (`•`, `○`, `—`) in the left slot.

3. **Recursive `EntryTree` + `EntryRow` & pure reorder helpers:**
   - `EntryTree` renders `EntryNode[]` recursively, passing `depth` (`paddingLeft: depth * 16`) and rendering a `1px solid var(--border-subtle)` vertical guide line for `depth > 0`.
   - Extract pure helper `resolveSiblingMove(siblings, id, direction)` and `resolveDropNeighbors(siblings, draggedId, targetId, position)` in `src/lib/entryReorder.ts` (TDD-tested) that return `{ prevId, nextId } | null` for `useHexisStore.reorder(id, prevId, nextId)`.
   - Use native HTML5 drag-and-drop (`draggable`, `onDragStart`, `onDragOver`, `onDrop`) scoped to matching `parent_id` siblings, with a crisp `2px` `#2E7CF6` top/bottom insertion indicator—zero external DnD library overhead.

4. **Compact inline popovers for Migrate (`>`) and Schedule (`<`):**
   - Clicking `>` or `<` on an open entry opens a compact inline panel directly below that row (no modal walls):
     - **Migrate (`>`):** Quick `Today` button + `<input type="date">` defaulting to tomorrow, confirming calls `store.migrate(id, targetDate)`.
     - **Schedule (`<`):** `<input type="month">` + `Undated Future` option, confirming calls `store.schedule(id, targetMonth)`.
   - Only one row popover or inline edit is active at a time; `Esc` cancels and calls `event.preventDefault()`.

5. **Delete + 5-second `UndoToast` (`Ctrl+Z`):**
   - `useHexisStore` already stores `lastDeleted: Entry[] | null` and exposes `undoDelete()`.
   - When `deleteEntry(id)` runs, `App.tsx` (or `UndoToast`) starts a 5-second timer. Clicking `Undo` or pressing `Ctrl+Z` (when not inside a text input/textarea) calls `undoDelete()` and clears the timer.

6. **Footer task stats (`done/total tasks`):**
   - Reuse/compute `done` and `total` (`status === "done"` over `status === "open" || status === "done"`) for the active date's tree via a pure helper in `src/lib/entryStats.ts` (or `pillStats.ts` if already present—check before creating) so the footer stays in sync with the viewed date while the pill continues showing Today's stats.

## Risks / Trade-offs

- **WebView2 HTML5 DnD quirks:** HTML5 drag-and-drop inside transparent WebView2 can occasionally swallow `dragend` if the pointer leaves the window. → Mitigation: clear drag state on both `onDrop` and `onDragEnd`, and always provide `Alt+ArrowUp`/`Alt+ArrowDown` keyboard reordering as a first-class alternative.
- **Tauri event listener in browser/Vitest:** `QuickInputBar` listening to `drawer:open` via `@tauri-apps/api/event` can throw when running outside Tauri. → Mitigation: wrap `listen(...)` in `.catch(() => undefined)` just like `DrawerShell.tsx` does.
