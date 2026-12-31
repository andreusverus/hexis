# Proposal

## Why

Two weeks of real daily use revealed two friction-heavy UI bugs (stuck nested-item creation on drawer close and a cold-boot OS window border) alongside three workflow gaps: marking tasks actively in progress (`doing`), automatically keeping unfinished tasks visible on Today until resolved instead of manually migrating them every morning, and working mouse drag-and-drop reordering/reparenting inside Tauri WebView2.

## What Changes

- **Fix stuck inline child input on drawer close:** Clear transient inline creation (`addingChildForId`), inline editing, and popover state whenever the drawer closes or reopens so unfinished nested drafts never strand a non-focusable input in the list.
- **Fix cold-boot OS drawer border:** Flush Win32 frame changes via `SetWindowPos(..., SWP_FRAMECHANGED | ...)` in `apply_tool_window_style` and ensure tool-window / DWM attributes are applied before showing the drawer on startup.
- **Add `doing` task status:** Extend `entries.status` via SQLite migration `v3` to support `'doing'` for `task` and `priority` entries. Toggle `open` ↔ `doing` via `W` key or row micro-action (rendered in Electric Blue `#2E7CF6`), keeping `Space` / symbol click as a fast toggle to/from `done`. Multiple tasks may be `doing` simultaneously.
- **BREAKING — Virtual rollover for unresolved tasks:** Unresolved `task` and `priority` entries (`status IN ('open', 'doing')`) from earlier dates (`log_date < today`) automatically appear on Today without duplicating SQLite rows. Completing a rolled-over task on Today stamps its `log_date = today` so it stays in Today's history. Remove the "open tasks from yesterday" review banner, and restrict manual `Move (>)` to scheduling tasks forward to a future date.
- **Pointer-event mouse drag-and-drop:** Replace HTML5 drag-and-drop (intercepted by Tauri v2 WebView2's native file-drop handler) with pointer-event dragging supporting both sibling reordering (before/after) and drag-to-nest/reparent (into another entry or out to root), persisted via fractional `sort_order` and `parent_id`.
- **Keep docs & specs in sync:** Update `docs/PRD_HEXIS.md`, `docs/DATA_MODEL_HEXIS.md`, `docs/UI_DESIGN_HEXIS.md`, and `ROADMAP_AND_STATUS.md` to match the new `doing` status, virtual rollover model, and pointer drag interactions.

## Capabilities

### New Capabilities
- None. All changes extend or refine existing capabilities.

### Modified Capabilities
- `edge-drawer-window`: Enforce Win32 `SWP_FRAMECHANGED` frame flush and pre-show DWM/tool-window styling on cold startup so no default OS border appears on initial boot.
- `sqlite-persistence`: Add schema migration `v3` allowing `'doing'` in `entries.status`, and include rolled-over unresolved tasks (`open` and `doing`) in Today's `taskStats` calculation.
- `journal-entries`: Support `'doing'` status transitions, virtual rollover queries for Today (and `log_date` stamping on completion), and generalized `move(id, parentId, prevId, nextId)` reparenting with cycle protection.
- `rapid-log-ui`: Clear transient inline creation/editing on drawer close/open, add `doing` visual indicator and `W` toggle, remove the yesterday open-tasks banner, limit `Move (>)` to future dates, and replace HTML5 drag with pointer-event reorder + drag-to-nest.

## Impact

- **Rust Backend:** `src-tauri/src/win32.rs`, `src-tauri/src/lib.rs`, `src-tauri/src/commands.rs`.
- **Database & Store:** `src/types/models.ts`, `src/lib/db/migrations.ts`, `src/lib/db/entriesRepo.ts`, `src/lib/entryReorder.ts`, `src/stores/useHexisStore.ts`.
- **Frontend UI:** `src/components/EntryTree.tsx`, `src/components/EntryRow.tsx`, `src/components/InlineChildInput.tsx`, `src/App.tsx`.
- **Tests & Docs:** Vitest suites (`migrations.test.ts`, `entriesRepo.test.ts`, `entryReorder.test.ts`, `useHexisStore.test.ts`), `cargo test`, `docs/PRD_HEXIS.md`, `docs/DATA_MODEL_HEXIS.md`, `docs/UI_DESIGN_HEXIS.md`, `ROADMAP_AND_STATUS.md`.
