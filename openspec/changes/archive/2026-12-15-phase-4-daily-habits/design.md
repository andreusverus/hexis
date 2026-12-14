# Design

## Context

See proposal.md for motivation. Implementation-relevant current state:

- `src/lib/db/habitsRepo.ts` already implements `create`, `update`, `archive`, `reorder`, `listForDate` (active + weekday-filtered, with `completedToday`/`streak` as of the queried date), and `toggle` — all covered by Phase 2 tests. No schema change is needed.
- `useHexisStore` already loads `habits = listForDate(viewedDate)` on every `sync()` and exposes `toggleHabit(id)` against the viewed date. It exposes no habit create/update/reorder/archive actions, and no way to list habits regardless of weekday.
- `src/App.tsx` composes `EntryTree`, `UndoToast`, `QuickInputBar` inside `DrawerShell`; there is no habit strip and the footer counts tasks only. `collection` state exists but only the Daily view is rendered (CollectionTabs arrive in Phase 5).
- Semantic Tailwind tokens already exist for the checked style (`bg-accent-blue-soft`, `border-accent-blue`, `text-text-primary`) and unchecked style (`bg-bg-elevated`, `border-border-subtle`, `text-text-muted`) — `src/styles/tokens.css:29-37`.

## Goals / Non-Goals

**Goals:**

- Render the strip and manager using only existing store state plus one small repository addition and store actions, following the established `mutate → sync` pattern.
- Keep all new pure logic (weekday-mask conversion) in `src/lib/` under TDD, per `AGENTS.md`.

**Non-Goals:**

- No repository redesign, no new tables, no migrations.
- No drag-and-drop for habits, no unarchive, no numeric/countable habits, no habit history view.
- No change to the pill's `stats:updated` payload (task counts only, per the Phase 1 spec); the habits counter is drawer-footer only.

## Decisions

### 1. Add `listAllActive()` to the habits repository

The manager must list active habits unscheduled for the viewed date, which `listForDate` cannot return. Add one repository method returning non-archived habits ordered by `sort_order ASC, created_at ASC`, with a unit test beside the existing `habitsRepo` tests.

Alternative considered: query `listForDate` for seven dates and deduplicate in the store — rejected; it multiplies streak computation work and obscures intent.

### 2. Store gains `allHabits` plus four management actions

`sync()` additionally loads `allHabits` via `listAllActive()`. New actions `createHabit`, `updateHabit`, `archiveHabit`, `reorderHabit` wrap the repository through the existing `mutate` helper, so strip, manager, and footer all refresh from one reload. `reorderHabit` takes the target id and direction; the store computes prev/next ids from `allHabits` order and passes them to `habitsRepo.reorder`.

### 3. `HabitStrip` is a thin store-bound component placed above `EntryTree`

Rendered by `App.tsx` only when `collection === "daily"`. It maps the already-filtered `habits` state to 26px pills (`h-[26px]`, horizontal scroll, `40px–44px` row with bottom hairline per UI_DESIGN §4.2), toggles via `toggleHabit`, and shows a muted mono streak suffix only when `streak > 0`. The trailing `+` (Lucide `Plus`, 14px) toggles manager visibility, held as local state in `App.tsx` (or the strip) — not in the global store, since it is ephemeral UI state.

Alternative considered: streak shown with a flame icon — rejected for anti-slop minimalism; a plain number needs no iconography decision.

### 4. Habit Manager is an inline expander, not a popover/mount-point feature

When open, the manager renders as a block between the strip and `EntryTree` (pushing the log down inside the existing scrollable section), with a bounded height and its own scroll if the habit list grows. `Esc` closes it (while respecting existing inline-edit `Esc` handling by not calling `preventDefault` when a row editor is active), and the name input auto-focuses on open, mirroring QuickInputBar. No portal, no overlay, no modal.

Each manager row edits inline: name text input, icon text input (single short glyph/emoji string, empty falls back to `•` on the pill), seven weekday toggle chips, up/down reorder buttons (Lucide `ChevronUp`/`ChevronDown`, 14px), and archive. Archive is a two-step inline affordance (Archive → Confirm) because there is no unarchive path; the habit's log history is retained in `habit_logs` either way.

Alternative considered: drag-and-drop reordering like entries — rejected; up/down buttons are keyboard-operable, smaller, and sufficient for a short habit list.

### 5. Weekday chips convert through a pure `src/lib/dates.ts` helper

Add masked-day helpers next to the existing `weekdayBit(date)` (`1 << getDay()`, Sunday=`1` … Saturday=`64`): convert a mask to a 7-entry boolean array (Sunday-first) and back, rejecting/zero-guarding mask `0` in the UI (save disabled or ignored when no day is selected, matching the spec). Written TDD-first with unit tests for `127`, `42` (Mon/Wed/Fri), `65` (weekend), and `0`.

### 6. Footer habit counter is computed in `App.tsx` from strip state

`done = habits.filter(h => h.completedToday).length`, `total = habits.length`. Because `habits` is already schedule-filtered for the viewed date, this is exact with no extra query or store field. Footer text becomes `{done}/{total} tasks · {habitsDone}/{habitsTotal} habits`.

## Risks / Trade-offs

- [Manager list and strip diverge after archive/edit of an unscheduled habit] → Both derive from the same `sync()` reload after every mutation; no optimistic local edits.
- [`completedToday` means "completed on viewed date", not literally today] → Pre-existing naming from Phase 2; the strip is date-scoped by design (spec scenario: toggle on a past viewed date). Renaming is out of scope.
- [Emoji icon input renders inconsistently in WebView2] → Acceptable: icon is a short free-text string truncated by the pill layout; default `•` always works.
- [Two-step archive adds a click] → Deliberate: archive has no undo in MVP (no repository unarchive), so the extra confirmation prevents accidental data-path loss.

## Migration Plan

No data migration. Rollback = revert the Phase 4 commit(s); `habits`/`habit_logs` tables are untouched by this change beyond normal reads/writes through the existing repository.
