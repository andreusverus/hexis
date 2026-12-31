# Tasks

## 1. Cold-Boot Win32 Drawer Border Fix

- [x] 1.1 Update `apply_tool_window_style` in `src-tauri/src/win32.rs` to call `SetWindowPos` with `SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE` after mutating window styles, and update `src-tauri/src/lib.rs` so tool-window and DWM styles apply before calling `drawer.show()` on startup; verify `cargo check` and `cargo test` pass inside `src-tauri/`.

## 2. Schema v3 (`doing` Status) & Journal Repository

- [x] 2.1 Add `"doing"` to `EntryStatus` in `src/types/models.ts` and append SQLite migration `v3` in `src/lib/db/migrations.ts` updating the `entries.status` `CHECK` constraint while preserving existing rows, hierarchy links, and indexes; add/update TDD unit tests in `src/lib/db/__tests__/migrations.test.ts` and verify `pnpm test` passes.
- [x] 2.2 Implement `doing` status transitions, priority pinning for `status IN ('open', 'doing')`, virtual rollover queries in `entriesRepo.tree` and `entriesRepo.taskStats` (pulling unresolved `task`/`priority` subtrees with `log_date < today` onto Today, excluding them from past dates, and stamping `log_date = today` on the subtree when completed on Today), and generalized `entriesRepo.move(id, parentId, prevId, nextId)` with cycle protection in `src/lib/db/entriesRepo.ts`; add TDD tests in `src/lib/db/__tests__/entriesRepo.test.ts` and verify `pnpm test` passes.
- [x] 2.3 Update `docs/DATA_MODEL_HEXIS.md` to document schema `v3` (`doing` status), virtual rollover query semantics, and `move` reparenting; verify doc matches `src/lib/db/migrations.ts` and `src/types/models.ts`.

## 3. Store & Pure Drag/Reorder Helpers

- [x] 3.1 Add `isDescendant` and pointer drop-zone/neighbor resolution helpers in `src/lib/entryReorder.ts` and update `resolveMigrateBounds` in `src/lib/dates.ts` for future-only manual move; add TDD tests in `src/lib/__tests__/entryReorder.test.ts` and `src/lib/__tests__/dates.test.ts` and verify `pnpm test` passes.
- [x] 3.2 Update `src/stores/useHexisStore.ts` to add `toggleDoing(id)` and `moveEntry(id, parentId, prevId, nextId)`, update `toggleDone(id)` for `'doing' -> 'done'` and Today rollover completion, and remove `yesterdayOpenCount`; update `src/stores/__tests__/useHexisStore.test.ts` and verify `pnpm test` passes.

## 4. Rapid Log UI: Inline State Reset, Doing State, Rollover & Pointer Drag

- [x] 4.1 Reset `addingChildForId`, `activePopover`, and active row inline `editing` on `drawer:close` and `drawer:open` in `src/components/EntryTree.tsx` and `src/components/EntryRow.tsx`, and remove the "yesterday open tasks" banner from `EntryTree.tsx`; verify `pnpm tsc --noEmit` passes.
- [x] 4.2 Add `doing` Electric Blue (`#2E7CF6`) indicator, `W` keyboard shortcut, and hover/focus micro-action toggle in `src/components/EntryRow.tsx` (keeping `Space`/symbol click for fast `done` toggle, multiple `doing` tasks allowed, and `Move (>)` restricted to future dates); verify `pnpm tsc --noEmit` passes.
- [x] 4.3 Replace HTML5 drag-and-drop in `src/components/EntryTree.tsx` and `src/components/EntryRow.tsx` with pointer-event dragging (`4px` threshold, `before`/`inside`/`after` drop zones, Electric Blue drop indicators, auto-expand on nest, cycle protection via `isDescendant`); verify `pnpm tsc --noEmit` and `pnpm build` pass.
- [x] 4.4 Sync `docs/PRD_HEXIS.md`, `docs/UI_DESIGN_HEXIS.md`, and `ROADMAP_AND_STATUS.md` with the new `doing` status, virtual rollover behavior, and pointer drag-and-drop; verify no stale manual-migration-only wording remains.

## 5. Final Verification

- [x] 5.1 Run full verification suite (`pnpm test`, `pnpm tsc --noEmit`, `pnpm build`, and `cargo check` / `cargo test` in `src-tauri/`) and confirm all checks pass cleanly.

## Workflow follow-up

- Run `/ponytail-review` on the branch diff before archiving.
- Manually verify cold-boot drawer border and pointer drag-and-drop on Windows 10/11 via `pnpm tauri dev` or `pnpm tauri build`.
- Archive the change with `/openspec-archive-change` once verified.
