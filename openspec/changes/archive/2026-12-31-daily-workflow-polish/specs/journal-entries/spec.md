# Spec Delta

## ADDED Requirements

### Requirement: Task doing status transitions
The journal repository SHALL support transitioning `task` and `priority` entries between `'open'` and `'doing'`, and transitioning `'doing'` entries directly to `'done'`. Multiple tasks MAY have status `'doing'` simultaneously.

#### Scenario: Toggle task between open and doing
- **WHEN** an `open` task or priority is marked `doing`
- **THEN** its `status` becomes `'doing'` and `completed_at` remains `NULL`
- **AND** toggling `doing` again returns its `status` to `'open'`

#### Scenario: Complete a doing task
- **WHEN** a `doing` task is toggled done
- **THEN** its `status` becomes `'done'` and `completed_at` is populated

### Requirement: Virtual rollover for unresolved tasks
When querying Today's Daily Log, the journal repository SHALL include unresolved `task` and `priority` entries (`status IN ('open', 'doing')`) from earlier dates along with their descendant subtrees without duplicating rows, and SHALL exclude those unresolved subtrees from past-date queries. Marking a rolled-over task `done` on Today SHALL stamp `log_date = today` on that task and its descendants.

#### Scenario: Unfinished task from yesterday appears on Today
- **WHEN** an `open` or `doing` task with nested children was created on Yesterday and the user loads Today's Daily Log
- **THEN** the task and its nested children appear in Today's tree without creating duplicate rows in SQLite
- **AND** loading Yesterday's Daily Log does not display that still-unresolved task

#### Scenario: Non-task entries stay on their original date
- **WHEN** a `note`, `event`, or `inspiration` entry was created on Yesterday and the user loads Today's Daily Log
- **THEN** the non-task entry remains on Yesterday and does not roll over to Today

#### Scenario: Completing a rolled-over task locks it to Today
- **WHEN** a rolled-over task from an earlier date is marked `done` while viewing Today
- **THEN** its `log_date` (and its descendants' `log_date`) updates to Today and its `status` becomes `'done'`
- **AND** it remains visible in Today's history on future days

### Requirement: Generalized move and reparenting with cycle protection
The journal repository SHALL provide a `move(id, parentId, prevId, nextId)` operation that moves an entry (and its subtree) to any target parent (or `NULL` for root) between optional sibling neighbors with fractional `sort_order` rebalancing, while rejecting any move that would set `parentId` to `id` or a descendant of `id`.

#### Scenario: Reparent entry under another entry
- **WHEN** an entry is moved with `parentId` set to another entry's `id`
- **THEN** its `parent_id` updates to that target and its `sort_order` places it between the specified neighbors

#### Scenario: Reject cyclic reparenting
- **WHEN** a move attempts to place an entry under itself or one of its own descendants
- **THEN** the repository rejects the move without modifying the hierarchy
