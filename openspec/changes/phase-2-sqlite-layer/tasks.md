# Tasks

## 1. Pure Domain Logic (TDD)

- [x] 1.1 Implement local date helpers (`src/lib/dates.ts`) for `YYYY-MM-DD` formatting, day arithmetic, and weekday bitmask (`1 << getDay()`); verify with `pnpm test` (`src/lib/__tests__/dates.test.ts`).
- [x] 1.2 Implement composable quick-input prefix parser (`src/lib/parser.ts`) supporting `* `, `! `, `- `, `o `, and empty-content handling; verify with `pnpm test` (`src/lib/__tests__/parser.test.ts`).
- [x] 1.3 Implement pure tree builder and fractional `sort_order` / rebalance helpers (`src/lib/entryTree.ts`); verify multi-level nesting, orphan fallback, midpoint, and `< 0.0001` rebalance with `pnpm test` (`src/lib/__tests__/entryTree.test.ts`).
- [x] 1.4 Implement pure custom-frequency habit streak calculator (`src/lib/habitStreak.ts`); verify scheduled/unscheduled gap handling, pending-today preservation, and reset behavior with `pnpm test` (`src/lib/__tests__/habitStreak.test.ts`).

## 2. SQLite Client & Migrations

- [x] 2.1 Implement `DbClient` interface, serialized transaction queue, and `@tauri-apps/plugin-sql` adapter in `src/lib/db/client.ts`; verify with `pnpm tsc --noEmit`.
- [x] 2.2 Implement `src/lib/db/migrations.ts` with `WAL` mode, `foreign_keys = ON`, `schema_migrations`, and `v1` DDL (`entries`, `habits`, `habit_logs` + indexes); verify idempotency and pragma execution with `pnpm test` (`src/lib/db/__tests__/migrations.test.ts`).

## 3. Repositories

- [x] 3.1 Implement `src/lib/db/entriesRepo.ts` (CRUD, tree fetch, fractional reorder with rebalance, `indent`/`outdent`, atomic `migrate (>)` and `schedule (<)`, and delete-with-snapshot restore); verify all operations with `pnpm test` (`src/lib/db/__tests__/entriesRepo.test.ts`).
- [x] 3.2 Implement `src/lib/db/habitsRepo.ts` (CRUD, archive, weekday bitmask filtering, binary `habit_logs` toggle, and streak hydration); verify all operations with `pnpm test` (`src/lib/db/__tests__/habitsRepo.test.ts`).

## 4. Zustand Store & Cross-Window Sync

- [x] 4.1 Implement `src/stores/useHexisStore.ts` managing active collection/date, entries tree, habits list, and `stats:updated` emission for Today's tasks (`entry_type = 'task'`, `status IN ('open', 'done')`); verify store actions and `stats:updated` payload with `pnpm test` (`src/stores/__tests__/useHexisStore.test.ts`).
- [x] 4.2 Run full Phase 2 verification (`pnpm test`, `pnpm tsc --noEmit`, `pnpm build`, and `cargo check` / `cargo test` in `src-tauri/`), then update `ROADMAP_AND_STATUS.md` Phase 2 checkboxes.

## Workflow follow-up

- Run `/ponytail-review` before archiving `phase-2-sqlite-layer`.
- Archive the change with `/openspec-archive-change` after review requirements are satisfied.
