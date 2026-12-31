# sqlite-persistence Specification

## Purpose

Manages local SQLite database initialization, schema versioning, integrity pragmas, and reactive store synchronization including cross-window progress updates to the floating edge pill.

## Requirements

### Requirement: Database initialization and integrity pragmas
The persistence layer SHALL initialize the local SQLite database with Write-Ahead Logging (`WAL`) mode and foreign key enforcement (`foreign_keys = ON`) enabled before executing any application queries, and SHALL apply append-only schema migrations up to version `3` (allowing `'doing'` in `entries.status`).

#### Scenario: First-time database startup
- **WHEN** the application opens the database for the first time
- **THEN** `WAL` journal mode and `foreign_keys = ON` are active and the `entries`, `habits`, and `habit_logs` tables and indexes are created with `'doing'` permitted in `entries.status`

#### Scenario: Subsequent database startup
- **WHEN** the application opens a database that already has the current schema version applied
- **THEN** applied migrations are not re-executed and existing data is preserved

#### Scenario: Upgrade from schema v2 to v3
- **WHEN** the application opens a v2 database with existing entries and parent/migration links
- **THEN** migration `v3` upgrades the `entries` table `CHECK` constraint to allow `'doing'` while preserving all rows, hierarchy links, and indexes

### Requirement: Reactive store hydration and today task progress sync
The application state store SHALL load entries for the active collection/date and habits for the active date, and emit a `stats:updated` event containing Today's completed and total task counts (including rolled-over unresolved `open` and `doing` tasks from earlier dates) whenever Today's task state changes.

#### Scenario: Today task count calculation
- **WHEN** Today's Daily Log contains 1 open task, 1 doing task, 3 done tasks, 1 migrated task, 2 notes, and Yesterday has 1 unresolved open task rolled over to Today
- **THEN** the emitted `stats:updated` payload reports `done: 3` and `total: 6`

#### Scenario: Viewing another date or collection
- **WHEN** the user switches to a past or future date and adds or updates an item there
- **THEN** `stats:updated` continues to reflect Today's tasks (Today's `done` tasks plus all unresolved `open`/`doing` tasks with `log_date <= today`)
