# Proposal

## Why

Phase 2 delivered the complete habits data layer (`habitsRepo`: CRUD, weekday bitmask filtering, binary toggle, streak computation) and the store already loads `habits` for the viewed date, but the drawer renders no habit UI: users cannot see today's habits, check them off, or manage them. Phase 4 surfaces that existing capability in the Daily view per `docs/PRD_HEXIS.md` §3.3 and `docs/UI_DESIGN_HEXIS.md` §4.2.

## What Changes

- Add a compact `HabitStrip` to the Daily view (between header and bullet log): horizontally scrollable row of 26px habit pills for habits scheduled on the viewed date, with a trailing `+` button.
- Single-click a pill toggles completion for the viewed date only (Electric Blue checked state); each pill shows a subtle streak indicator when the streak is greater than 0.
- Add a minimal inline Habit Manager popover (opened from `+`), listing all active habits with add, rename, icon/emoji, weekday frequency (default Daily = mask `127`), reorder, and archive.
- Update the drawer footer to include the habits completion counter for the viewed date (`x/y habits`) alongside the existing task counter.
- Extend `useHexisStore` with habit management actions backed by the existing `habitsRepo` (no schema or repository changes expected).
- No breaking changes. No new dependencies.

## Capabilities

### New Capabilities

<!-- None. UI behavior extends the existing habits and rapid-log capabilities. -->

### Modified Capabilities

- `habits-tracking`: add UI requirements — habit strip display and toggle, inline habit manager (create/edit/reorder/archive UI on top of the existing repository contract).
- `rapid-log-ui`: the minimalist daily footer requirement gains a habits completion counter (`x/y habits` for the viewed date).

## Impact

- New components: `src/components/HabitStrip.tsx`, `src/components/HabitManager.tsx` (inline popover inside the 340px drawer, no modal wall).
- Modified: `src/App.tsx` (compose strip + footer counter), `src/stores/useHexisStore.ts` (habit create/update/reorder/archive actions; strip reads existing `habits` state).
- Possibly a small pure helper for weekday-mask <-> day-selector conversion in `src/lib/` with unit tests, if the manager needs mask editing logic beyond inline bit toggling.
- Docs sync on completion: `ROADMAP_AND_STATUS.md` Phase 4 checkboxes. `docs/PRD_HEXIS.md` / `docs/UI_DESIGN_HEXIS.md` already describe this behavior; no doc changes expected unless implementation decisions below are approved as spec changes.
- Out of scope: countable/numeric habits (v2 per PRD), habit history views, unarchive UI (no repository support today), CollectionTabs / Inbox / Future views and Settings (Phase 5). Toggle applies to the viewed date, not only today.
