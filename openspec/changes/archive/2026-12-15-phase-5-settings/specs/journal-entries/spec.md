# Spec Delta

## MODIFIED Requirements

### Requirement: Entry CRUD and tree assembly
The journal repository SHALL create, read, update, and delete entries in the `daily` collection, and assemble flat rows for a daily date into a multi-level tree ordered by `sort_order` ascending (with `created_at` ascending as tie-breaker).

#### Scenario: Multi-level tree assembly
- **WHEN** entries for a date include top-level items, child items, and grandchild items
- **THEN** the assembled tree places each child under its parent's `children` array in ascending `sort_order`

#### Scenario: Orphaned parent fallback
- **WHEN** an entry references a `parent_id` not present in the loaded result set
- **THEN** the entry is treated as a root node rather than being dropped

## REMOVED Requirements

### Requirement: Atomic manual migration and scheduling
**Reason**: Collections (`Inbox` and `Future Log`) and `<` scheduling are removed in Phase 5; Hexis focuses strictly on the `Daily` log.
**Migration**: Replaced by `Atomic manual migration` covering `>` migration across daily dates only.

## ADDED Requirements

### Requirement: Atomic manual migration
The journal repository SHALL execute manual migration (`>`) to a target daily date inside an atomic transaction that copies the open subtree (`parent_id = NULL` on the root copy, preserving `entry_type`, `content`, and `origin_entry_id`) while marking open source entries as `migrated` with `migrated_to_id`.

#### Scenario: Migrate task to target date
- **WHEN** an open task is migrated to a target date
- **THEN** a new open task is created on the target date with `parent_id = NULL` and `origin_entry_id` set to the source `id`, and the source entry is updated to `status = 'migrated'` and `migrated_to_id` set to the new `id`

#### Scenario: Migrate nested subtree to target date
- **WHEN** a parent entry with nested children is migrated
- **THEN** the full subtree is copied to the target date with preserved parent links and open source items are marked `migrated`
