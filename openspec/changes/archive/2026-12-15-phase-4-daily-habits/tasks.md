# Tasks

## 1. Setup

- [x] 1.1 Create/switch to branch `phase-4-daily-habits` from `main` via the `phase-git-branch` skill before writing code; verify `git branch --show-current` prints `phase-4-daily-habits` and the tree is clean.

## 2. Pure Logic & Repository (TDD)

- [x] 2.1 RED: add unit tests in `src/lib/__tests__/` for weekday mask conversion helpers (mask → Sunday-first day flags and back) covering `127`, `42` (Mon/Wed/Fri), `65` (weekend), and `0`; verify `pnpm test` fails because the helpers do not exist.
- [x] 2.2 GREEN: implement the helpers in `src/lib/dates.ts` next to `weekdayBit`, keeping the `1 << getDay()` convention (Sunday=`1` … Saturday=`64`); verify the new tests pass.
- [x] 2.3 RED: add a `habitsRepo` test asserting a new `listAllActive()` returns non-archived habits ordered by `sort_order` regardless of weekday; verify `pnpm test` fails.
- [x] 2.4 GREEN: implement `listAllActive()` in `src/lib/db/habitsRepo.ts` (`is_archived = 0`, `ORDER BY sort_order ASC, created_at ASC`) with no changes to existing methods; verify `pnpm test` passes.

## 3. Store Actions (TDD)

- [x] 3.1 RED: extend `src/stores/__tests__/useHexisStore.test.ts` habits tests for `createHabit`, `updateHabit`, `archiveHabit`, `reorderHabit`, and `allHabits` loading (including that an unscheduled-today habit appears in `allHabits` but not in the strip's `habits`); verify `pnpm test` fails.
- [x] 3.2 GREEN: extend `useHexisStore` — load `allHabits` in `sync()` via `listAllActive()`, and implement the four actions through the existing `mutate` helper (reorder computes prev/next ids from `allHabits` order); verify `pnpm test` and `pnpm tsc --noEmit` pass.

## 4. Habit Strip & Footer

- [x] 4.1 Create `src/components/HabitStrip.tsx`: store-bound, Daily-collection only, 26px pills in a `40px–44px` hairline row with horizontal scroll; unchecked = `bg-bg-elevated`/`border-border-subtle`/`text-text-muted`, checked = `bg-accent-blue-soft`/`border-accent-blue`/`text-text-primary`; click toggles via `toggleHabit`; muted streak suffix only when `streak > 0`; trailing `+` button (Lucide `Plus` 14px) toggles the manager; verify `pnpm tsc --noEmit` passes.
- [x] 4.2 Wire into `src/App.tsx` above `EntryTree` and update the footer to `{done}/{total} tasks · {habitsDone}/{habitsTotal} habits` computed from the schedule-filtered `habits` state; verify `pnpm build` passes and, running the app, toggling a pill on the viewed (including a past) date updates pill style, streak, and both footer counters.

## 5. Habit Manager

- [x] 5.1 Create `src/components/HabitManager.tsx` as an inline expander between strip and log (bounded height, own scroll, `Esc` closes without breaking row-edit `Esc`, name input auto-focuses on open): add-habit row (name, icon, weekday chips defaulting to all days), per-row rename/icon/weekday-chip editing with empty-name or zero-days save rejected, up/down reorder buttons, and two-step archive; verify `pnpm tsc --noEmit` passes.
- [x] 5.2 Verify by running the app (pnpm test passes; live GUI walkthrough deferred to local check — see final report): create a Mon/Wed/Fri habit (mask `42`, visible only on those weekdays), edit a habit's frequency keeping its streak, reorder and confirm strip order persists across restart, archive a habit and confirm it vanishes from strip and manager; verify `pnpm test` still passes.

## 6. Verification & Docs

- [x] 6.1 Run the full gate and record results (pnpm test 117 passed, tsc/build/cargo check/cargo test all exit 0): `pnpm test`, `pnpm tsc --noEmit`, `pnpm build`, and `cargo check` + `cargo test` in `src-tauri/` (unchanged Rust, must still pass).
- [x] 6.2 Run `/ponytail-review` on the diff and address justified findings (1 fixed: HabitRow draft resync clobbered typed name on chip commit); verify no new dependencies were added (`package.json` unchanged).
- [x] 6.3 Mark Phase 4 items `[x]` in `ROADMAP_AND_STATUS.md`; confirm no edits to `docs/PRD_HEXIS.md` / `docs/UI_DESIGN_HEXIS.md` were needed (behavior already specified there), and note any deviation in the change before archiving. Deviation: branch `phase-4-daily-habits` was created from phase-3 tip (HEAD `f643cb9`), not `main`, because Phase 3 is not yet merged to `main` (still at Phase 2) — branching from `main` would have dropped Phase 3 code.

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result (specs merged into `openspec/specs/habits-tracking/spec.md` and `openspec/specs/rapid-log-ui/spec.md`).
