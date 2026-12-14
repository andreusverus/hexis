# sqlite-persistence Specification

## Purpose

Manages local SQLite database initialization, schema versioning, integrity pragmas, and reactive store synchronization including cross-window progress updates to the floating edge pill.

## Requirements

### Requirement: Database initialization and integrity pragmas
The persistence layer SHALL initialize the local SQLite database with Write-Ahead Logging (`WAL`) mode and foreign key enforcement (`foreign_keys = ON`) enabled before executing any application queries.

#### Scenario: First-time database startup
- **WHEN** the application opens the database for the first time
- **THEN** `WAL` journal mode and `foreign_keys = ON` are active and the `entries`, `habits`, and `habit_logs` tables and indexes are created

#### Scenario: Subsequent database startup
- **WHEN** the application opens a database that already has the current schema version applied
- **THEN** applied migrations are not re-executed and existing data is preserved

### Requirement: Reactive store hydration and today task progress sync
The application state store SHALL load entries for the active collection/date and habits for the active date, and emit a `stats:updated` event containing Today's completed and total task counts whenever Today's task state changes.

#### Scenario: Today task count calculation
- **WHEN** Today's Daily Log contains 2 open tasks, 3 done tasks, 1 migrated task, and 2 notes
- **THEN** the emitted `stats:updated` payload reports `done: 3` and `total: 5`

#### Scenario: Viewing another date or collection
- **WHEN** the user switches to a past date, Inbox, or Future Log and adds or updates an item there
- **THEN** `stats:updated` continues to reflect Today's tasks only (`entry_type = 'task'` with status `open` or `done` on Today's date)
