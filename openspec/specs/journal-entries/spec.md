# journal-entries Specification

## Purpose

Provides Bullet Journal entry persistence, hierarchical nesting, fractional ordering, atomic manual migration and scheduling, snapshot-based delete restoration, and quick-input prefix parsing.

## Requirements

### Requirement: Entry CRUD and tree assembly
The journal repository SHALL create, read, update, and delete entries across `daily`, `inbox`, and `future` collections, and assemble flat rows for a collection/date into a multi-level tree ordered by `sort_order` ascending (with `created_at` ascending as tie-breaker).

#### Scenario: Multi-level tree assembly
- **WHEN** entries for a date include top-level items, child items, and grandchild items
- **THEN** the assembled tree places each child under its parent's `children` array in ascending `sort_order`

#### Scenario: Orphaned parent fallback
- **WHEN** an entry references a `parent_id` not present in the loaded result set
- **THEN** the entry is treated as a root node rather than being dropped

### Requirement: Fractional ordering and sibling rebalancing
The journal repository SHALL assign new entries `max(sort_order) + 1000.0` within their sibling group, compute midpoint values when reordering between two siblings, and rebalance all siblings under that parent to `1000, 2000, 3000...` when the gap drops below `0.0001`.

#### Scenario: Reorder between two siblings
- **WHEN** an entry is moved between siblings with `sort_order` `1000.0` and `2000.0`
- **THEN** the moved entry receives `sort_order` `1500.0` without modifying other siblings

#### Scenario: Precision threshold rebalance
- **WHEN** an entry is moved between two siblings whose `sort_order` difference is less than `0.0001`
- **THEN** all siblings in that parent group are renumbered atomically to `1000.0, 2000.0, ...`

### Requirement: Multi-level indent and outdent
The journal repository SHALL support indenting an entry to become the last child of its immediately preceding sibling, and outdenting a nested entry to become the sibling immediately following its current parent.

#### Scenario: Indent under preceding sibling
- **WHEN** an entry with a preceding sibling is indented
- **THEN** its `parent_id` becomes the preceding sibling's `id` and its `sort_order` places it after any existing children of that sibling

#### Scenario: Indent first sibling is a no-op
- **WHEN** the first entry in a sibling group is indented
- **THEN** no change occurs

#### Scenario: Outdent nested entry
- **WHEN** a nested entry is outdented
- **THEN** its `parent_id` becomes its former parent's `parent_id` and its `sort_order` places it immediately after its former parent

### Requirement: Atomic manual migration and scheduling
The journal repository SHALL execute manual migration (`>`) to a target daily date and scheduling (`<`) to the Future Log inside atomic transactions that create a single new flat entry (`parent_id = NULL`, preserving `is_priority`, `is_inspiration`, `content`, and `origin_entry_id`) while marking only the source entry as `migrated` or `scheduled` with `migrated_to_id`.

#### Scenario: Migrate task to target date
- **WHEN** an open task is migrated to a target date
- **THEN** a new open task is created on the target date with `parent_id = NULL` and `origin_entry_id` set to the source `id`, and the source entry is updated to `status = 'migrated'` and `migrated_to_id` set to the new `id`

#### Scenario: Schedule entry to Future Log
- **WHEN** an open entry is scheduled to a target month (or undated Future Log)
- **THEN** a new open entry is created in `collection = 'future'` with `parent_id = NULL` and `origin_entry_id` set, and the source entry is updated to `status = 'scheduled'`

#### Scenario: Parent entry migration leaves children in place
- **WHEN** a parent entry with nested children is migrated
- **THEN** only the parent entry is copied to the target date as a flat item and its children remain on the source date

### Requirement: Delete with subtree snapshot restore
The journal repository SHALL return a pre-delete subtree snapshot when deleting an entry (with cascade delete of descendants) and SHALL restore the entire snapshot atomically on undo.

#### Scenario: Delete and restore subtree
- **WHEN** a parent entry with nested children is deleted and then restored from its snapshot
- **THEN** the parent and all descendants are re-inserted in parent-before-child order with their original IDs, fields, and hierarchy

### Requirement: Composable quick-input prefix parsing
The input parser SHALL interpret optional leading signifier prefixes (`* ` for priority, `! ` for inspiration, in either order) followed by an optional type prefix (`- ` for note, `o ` for event, otherwise `task`) and trim remaining content.

#### Scenario: Composable signifier and type prefixes
- **WHEN** the user inputs `* - Call Alice`
- **THEN** the parser produces `entry_type: 'note'`, `is_priority: 1`, `is_inspiration: 0`, and `content: 'Call Alice'`

#### Scenario: Inspiration event prefix
- **WHEN** the user inputs `! o Design review`
- **THEN** the parser produces `entry_type: 'event'`, `is_priority: 0`, `is_inspiration: 1`, and `content: 'Design review'`

#### Scenario: Plain text default
- **WHEN** the user inputs `Buy milk` with no prefix
- **THEN** the parser produces `entry_type: 'task'`, `is_priority: 0`, `is_inspiration: 0`, and `content: 'Buy milk'`

#### Scenario: Empty content after prefixes
- **WHEN** the user inputs `* -   ` with no remaining non-whitespace text
- **THEN** the parser produces `content: ''` so callers can reject empty submissions
