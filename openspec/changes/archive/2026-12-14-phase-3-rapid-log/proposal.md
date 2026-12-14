# Proposal: Phase 3 — Bullet Journal Rapid Log & Multi-Level Nesting

## Why

Phase 1 delivered the floating two-window shell (`pill` + `drawer`) and Phase 2 delivered the SQLite repositories, parser, and Zustand store (`useHexisStore`), but the drawer body is still an empty placeholder. Users need the core Daily Rapid Log UI inside the `340px` drawer to capture, nest, edit, reorder, migrate, schedule, and delete Bullet Journal entries with keyboard-first speed.

## What Changes

- Add `DateNav` in the drawer header (`< MON · DEC 14 >`, prev/next day arrows, click date to jump back to Today).
- Add `QuickInputBar` at the bottom of the drawer with live signifier/type preview (`•`, `○`, `—`, `*`, `!`), `Enter` to submit, and automatic focus whenever `drawer:open` fires.
- Add recursive `EntryTree` and `EntryRow` components rendering all Ryder Carroll symbols (`•`, `○`, `—`, `×`, `>`, `<`, `*`, `!`), `16px` per-level indentation with `1px` vertical guide lines, collapse/expand toggles for parent entries, and hover/focus micro-actions.
- Support inline text editing (`Enter` save, `Esc` cancel), `Tab` / `Shift+Tab` multi-level indent/outdent, `Alt+ArrowUp` / `Alt+ArrowDown` sibling reordering, and HTML5 drag-and-drop sibling/level reordering.
- Support manual Migrate (`>`) to Today or a chosen target date and Schedule (`<`) to the Future Log (optional month or undated) via compact inline popovers.
- Support entry deletion with a 5-second non-intrusive `UndoToast` and `Ctrl+Z` shortcut.
- Add the minimalist `28px` footer showing `done/total tasks` (plus `Alt+Q` hint) and wire `DrawerShell` so `Esc` cancels active inline edits/popovers before closing the drawer.

## Capabilities

### New Capabilities
- `rapid-log-ui`: Interactive Daily Bullet Journal Rapid Log UI inside the drawer—date navigation, smart quick-input capture with auto-focus, recursive multi-level entry tree with Ryder Carroll signifiers, inline editing, keyboard/drag reordering, manual migrate/schedule popovers, delete undo toast, and footer summary.

### Modified Capabilities
- `edge-drawer-window`: Update header slot support for `DateNav` and clarify `Esc` key precedence so active inline edits or popovers are cancelled before closing the drawer.

## Impact

- **New UI components (`src/components/`):** `DateNav.tsx`, `QuickInputBar.tsx`, `EntryTree.tsx`, `EntryRow.tsx`, `UndoToast.tsx` (and small pure helpers in `src/lib/` if needed for date label formatting / drag neighbor resolution).
- **Modified files:** `src/components/DrawerShell.tsx` (header center slot + `Esc` `defaultPrevented` guard), `src/App.tsx` (compose Daily Rapid Log view + footer), `src/lib/dates.ts` (format `MON · DEC 14` header label).
- **Store / DB:** Uses existing `useHexisStore` actions (`shiftDate`, `setView`, `addEntry`, `toggleDone`, `editContent`, `setCollapsed`, `deleteEntry`, `undoDelete`, `indent`, `outdent`, `reorder`, `migrate`, `schedule`) with zero new npm dependencies and no Rust changes.
