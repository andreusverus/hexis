# Proposal

## Why

Phase 1 delivered the two-window (`pill` and `drawer`) floating edge shell, OS integration, and `stats:updated` listener, but Hexis currently has no local persistence, domain repositories, quick-input parsing, or reactive store. Phase 2 builds the local-first SQLite data layer, pure domain logic, and Zustand store so Phases 3–5 can bind directly to tested repositories and state actions.

## What Changes

- Add TypeScript SQLite client and migration runner (`src/lib/db/client.ts`, `src/lib/db/migrations.ts`) initializing `hexis.db` with `WAL` mode, `foreign_keys = ON`, and `v1` DDL (`entries`, `habits`, `habit_logs`).
- Add `entriesRepo` (`src/lib/db/entriesRepo.ts`) with CRUD, `O(n)` tree builder, fractional `sort_order` reordering with sibling rebalancing, `indent`/`outdent` nesting, atomic `migrate (>)` and `schedule (<)` transactions, and snapshot-based delete/restore.
- Add `habitsRepo` (`src/lib/db/habitsRepo.ts`) with CRUD, 7-bit weekday bitmask filtering (`1..127`), binary completion toggle per date, and custom-frequency streak calculation.
- Add pure quick-input prefix parser (`src/lib/parser.ts`) supporting composable signifiers (`* `, `! `) and entry types (`- ` note, `o ` event, default task).
- Add Zustand store (`src/stores/useHexisStore.ts`) coordinating active collection/date state, entry/habit mutations, and emitting `stats:updated` (`done`/`total` for Today's tasks) to synchronize `pill`.

## Capabilities

### New Capabilities
- `sqlite-persistence`: Local SQLite initialization, schema migration tracking, WAL/foreign-key enforcement, and reactive store hydration with cross-window `stats:updated` emission.
- `journal-entries`: Bullet Journal entry persistence, recursive tree assembly, fractional ordering, multi-level nesting, atomic manual migration/scheduling transactions, snapshot restore, and quick-input prefix parsing.
- `habits-tracking`: Habit definitions with 7-bit weekday frequency masks, date-filtered queries, completion toggling, and custom-frequency streak calculation.

### Modified Capabilities
<!-- None — `edge-drawer-window` already specifies `stats:updated` consumption on `pill`. -->

## Impact

- **New modules**: `src/lib/db/client.ts`, `src/lib/db/migrations.ts`, `src/lib/db/entriesRepo.ts`, `src/lib/db/habitsRepo.ts`, `src/lib/parser.ts`, `src/stores/useHexisStore.ts`, and pure helper/test files under `src/lib/`.
- **Dependencies**: Uses existing `@tauri-apps/plugin-sql`, `@tauri-apps/api`, and `zustand`.
- **Testing**: Pure domain logic and repository behavior (against a `DbClient` abstraction) are covered by Vitest unit tests (`pnpm test`).
