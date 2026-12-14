# Design

## Context

Phase 1 established the two-window (`pill` and `drawer`) Tauri v2 shell and registered `tauri_plugin_sql` in `src-tauri/src/lib.rs`, with `PillApp.tsx` listening for `stats:updated` events. No local database client, migrations, repositories, parser, or Zustand store exist yet. See `proposal.md` for motivation and `docs/DATA_MODEL_HEXIS.md` for the SQLite DDL and domain types.

## Goals / Non-Goals

**Goals:**
- Provide a clean `DbClient` abstraction over `@tauri-apps/plugin-sql` so all repository logic, migrations, and transactions are unit-testable in Vitest without a live Tauri WebView.
- Keep all SQL isolated inside `src/lib/db/` and pure logic (tree builder, fractional ordering, date/bitmask math, parser) isolated in pure functions for strict TDD.
- Hydrate Zustand store state and emit `stats:updated` (`done`/`total` for Today's tasks) across windows.

**Non-Goals:**
- UI components (Phases 3–5).
- Rust-side `tauri_plugin_sql::Migration` definitions (all schema SQL stays in `src/lib/db/migrations.ts`).
- Subtree migration (manual `>` and `<` operate on a single entry with `parent_id = NULL` per `docs/DATA_MODEL_HEXIS.md`).
- Auto-migration of unfinished tasks across days.

## Decisions

### 1. TypeScript `migrations.ts` + `DbClient` Interface
- **Decision**: Define a minimal `DbClient` interface (`execute`, `select`, `transaction`) in `src/lib/db/client.ts` wrapping `@tauri-apps/plugin-sql` `Database.load("sqlite:hexis.db")`, and run `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;` plus versioned `schema_migrations` DDL in `src/lib/db/migrations.ts`.
- **Rationale**: Keeps all SQL in `src/lib/db/` per `AGENTS.md`, allows an in-memory/SQLite-backed or mock `DbClient` in Vitest, and avoids duplicating schema logic in Rust.
- **Alternative**: Rust-side `tauri_plugin_sql::Migration` in `src-tauri/src/lib.rs` (rejected because it splits SQL ownership and is harder to test alongside TypeScript repositories).

### 2. Pure Domain Helpers Separated from SQL Queries
- **Decision**: Extract pure functions for tree assembly (`buildEntryTree`), fractional `sort_order` calculation & rebalance detection, date/weekday bitmask & streak calculation, and composable prefix parsing (`src/lib/parser.ts`).
- **Rationale**: Enables fast, deterministic RED–GREEN–REFACTOR unit testing without mocking SQL for every edge case.

### 3. Composable Prefix Parser (`src/lib/parser.ts`)
- **Decision**: Parse zero or more leading signifiers (`* ` for `is_priority`, `! ` for `is_inspiration`, in any order without repeating) followed by an optional type prefix (`- ` for `note`, `o ` for `event`, default `task`), trimming remaining content.
- **Rationale**: Matches Bullet Journal shorthand naturally while remaining unambiguous and reversible in a single pass.

### 4. Today-Only `stats:updated` Calculation
- **Decision**: `useHexisStore.ts` computes `{ done, total }` strictly over Today's `daily` entries where `entry_type = 'task'` and `status IN ('open', 'done')`, and emits `stats:updated` via `@tauri-apps/api/event` `emit` after initialization and any mutation affecting Today's tasks.
- **Rationale**: Keeps the `pill` progress indicator consistent regardless of whether the user is browsing yesterday's log, Inbox, or Future Log.

### 5. Single-Entry Flat Migration (`>`) and Scheduling (`<`)
- **Decision**: Both `migrateEntry` and `scheduleEntry` run inside a single SQLite transaction: insert one new entry (`parent_id = NULL`, `sort_order = max + 1000.0`, `origin_entry_id = source.id`) and update the source entry (`status = 'migrated' | 'scheduled'`, `migrated_to_id = new_id`).
- **Rationale**: Directly implements `docs/DATA_MODEL_HEXIS.md` §4.2–4.3 and avoids orphaned or duplicated subtree edge cases.

## Risks / Trade-offs

- **Tauri `plugin-sql` transaction behavior under concurrent calls** → Serialize write transactions through a lightweight async queue in `client.ts` so `BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK` cannot interleave on the single SQLite connection.
- **Local vs. UTC date drift** → Use a dedicated local-date formatter (`YYYY-MM-DD` from local `Date` components, never `toISOString().slice(0, 10)`) so late-night entries land on the user's local calendar day.
- **Cross-window `emit` in Vitest / non-Tauri environments** → Guard `emit("stats:updated", ...)` with a safe wrapper or injected emitter so store unit tests run cleanly in Node/Vitest.
