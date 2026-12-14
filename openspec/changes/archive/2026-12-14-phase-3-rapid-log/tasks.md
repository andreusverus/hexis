# Tasks

## 1. Pure Helpers & Shell Hooks

- [x] 1.1 Add `formatHeaderDate` (`MON · DEC 14`) to `src/lib/dates.ts` using TDD and verify with `pnpm test`
- [x] 1.2 Add `src/lib/entryReorder.ts` (`resolveSiblingMove`, `resolveDropNeighbors`, and active-tree task stats helper) using TDD and verify with `pnpm test`
- [x] 1.3 Update `src/components/DrawerShell.tsx` to accept `headerCenter?: ReactNode` and ignore `Escape` when `event.defaultPrevented` is true; verify with `pnpm tsc --noEmit`

## 2. Date Navigation & Quick-Input Bar

- [x] 2.1 Create `src/components/DateNav.tsx` (`< MON · DEC 14 >`, prev/next arrows calling `shiftDate`, click date to jump to Today) and verify TypeScript compilation
- [x] 2.2 Create `src/components/QuickInputBar.tsx` with live `parseQuickInput` signifier/type preview (`•`, `○`, `—`, `*`, `!`), `Enter` submit, and `drawer:open` auto-focus; verify TypeScript compilation

## 3. Recursive Entry Tree, Editing, Nesting & Reordering

- [x] 3.1 Create `src/components/EntryRow.tsx` rendering Ryder Carroll symbols (`•`, `○`, `—`, `×`, `>`, `<`, `*`, `!`), click-to-toggle task completion, collapse/expand toggle, and hover/focus micro-actions; verify TypeScript compilation
- [x] 3.2 Add inline text editing (`Enter` save, `Esc` cancel with `preventDefault()`), `Tab` / `Shift+Tab` indent/outdent, `Alt+ArrowUp` / `Alt+ArrowDown` sibling move, and HTML5 sibling drag-and-drop to `EntryRow.tsx`; verify TypeScript compilation
- [x] 3.3 Create recursive `src/components/EntryTree.tsx` with `16px` depth indentation, `1px` vertical guide lines, and empty-date state; verify TypeScript compilation

## 4. Manual Migrate, Schedule & Delete Undo

- [x] 4.1 Add compact inline Migrate (`>`) popover (Today shortcut + date picker) and Schedule (`<`) popover (month picker + Undated Future) to `EntryRow.tsx` with `Esc` cancel (`preventDefault()`); verify TypeScript compilation
- [x] 4.2 Create `src/components/UndoToast.tsx` with 5-second auto-dismiss timer, Undo button, and `Ctrl+Z` shortcut wired to `undoDelete()`; verify TypeScript compilation

## 5. Drawer Composition & Full Verification

- [x] 5.1 Wire `DateNav`, `EntryTree`, `QuickInputBar`, `UndoToast`, and minimalist footer (`done/total tasks · Alt+Q`) in `src/App.tsx`; verify `pnpm test`, `pnpm tsc --noEmit`, `pnpm build`, and `cargo check` / `cargo test` pass cleanly
- [x] 5.2 Run `/ponytail-review` on the Phase 3 diff and update `ROADMAP_AND_STATUS.md` Phase 3 checkboxes

## Workflow follow-up

- Archive the change (`openspec-archive-change`) after verification and review pass.
