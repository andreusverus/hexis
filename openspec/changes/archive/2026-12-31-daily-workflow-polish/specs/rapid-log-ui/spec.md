# Spec Delta

## ADDED Requirements

### Requirement: Transient inline state resets on drawer close and open
When the drawer closes (`drawer:close`) or reopens (`drawer:open`), the rapid log UI SHALL discard any active inline nested-child creation input (`InlineChildInput`), exit active inline row editing, and close open move popovers so no non-navigable input remains stranded in the list.

#### Scenario: Closing drawer mid nested-item creation
- **WHEN** the user opens an inline nested child input (`Shift+Enter`), types partial text, and closes the drawer
- **THEN** the inline child input closes and discards the unfinished draft
- **AND** reopening the drawer allows full keyboard `ArrowUp` / `ArrowDown` navigation across all entry rows without mouse intervention

### Requirement: Canvas click inline item creation
Clicking empty canvas whitespace below the entry list (or anywhere in an empty daily log) SHALL spawn an inline entry input row directly in the canvas supporting all rapid-log prefixes (`* `, `! `, `- `, `o `), keeping focus for consecutive items on `Enter`, and closing cleanly on `Esc`, empty `Enter`, empty blur, or drawer close/open.

#### Scenario: Click empty canvas to add an entry
- **WHEN** the user clicks empty whitespace below the entry list and types a task and presses `Enter`
- **THEN** the entry is created in the active date's root list and the inline input resets ready for another entry
- **AND** pressing `Esc` or closing the drawer dismisses the inline input cleanly

### Requirement: Doing state indicator and toggle
Open and doing `task` (`□`) and `priority` (`*`) rows SHALL support toggling `'doing'` via the `W` key on a focused row or a hover/focus row micro-action, rendering an Electric Blue (`#2E7CF6`) active indicator while keeping `Space` and symbol click as a direct toggle to/from `'done'`.

#### Scenario: Mark task as doing via keyboard or action button
- **WHEN** the user presses `W` on a focused open task row (or clicks its doing micro-action)
- **THEN** the task enters `'doing'` state with an Electric Blue indicator and retains row focus
- **AND** pressing `W` again returns it to `'open'`, while pressing `Space` marks it `'done'`

## MODIFIED Requirements

### Requirement: Keyboard type cycling, nesting, and reordering
Focused entry rows SHALL support `Shift+ArrowLeft` / `Shift+ArrowRight` to cycle open entry type (`task` ↔ `priority` ↔ `inspiration` ↔ `event` ↔ `note`), `*` / `!` to toggle between priority/inspiration and `task`, `Tab` / `Shift+Tab` multi-level indent/outdent, and `Alt+ArrowUp` / `Alt+ArrowDown` sibling reordering, while preserving row focus after each operation. Unresolved (`open` or `doing`) `priority` (`*`) tasks SHALL pin to the top of their sibling list and unpin when marked `done` (`☑`).

#### Scenario: Cycle entry type and signifiers
- **WHEN** the user presses `Shift+ArrowRight` or `*` / `!` on a focused open entry row
- **THEN** the entry updates its type or signifier and keeps keyboard focus on that row

#### Scenario: Keyboard indent and outdent
- **WHEN** a focused entry row receives `Tab` or `Shift+Tab`
- **THEN** `Tab` nests the entry under its preceding sibling and `Shift+Tab` outdents it one level

#### Scenario: Keyboard sibling reorder
- **WHEN** a focused entry row receives `Alt+ArrowUp` or `Alt+ArrowDown`
- **THEN** the entry swaps position with its adjacent sibling in that direction

### Requirement: Drag-and-drop sibling reordering
Entry rows SHALL support pointer-event mouse dragging (without relying on WebView2 HTML5 drag events) with a floating held-row ghost and parting-row shift to reorder an entry before or after another row at any level (50/50 vertical split), or drag right (`>= 24px`) over a row to nest it as a child, with Electric Blue drop indicators and cycle protection.

#### Scenario: Reorder siblings via drag and drop
- **WHEN** the user drags an entry row by mouse past the `4px` movement threshold and releases it on the top or bottom half of another row
- **THEN** the entry moves before or after that target row (adopting the target's parent) and persists its new `parent_id` and `sort_order`

#### Scenario: Nest entry via mouse pointer drag
- **WHEN** the user drags an entry row rightward (`>= 24px`) over another non-descendant row and releases
- **THEN** the entry becomes a child of the target row, expands the target if collapsed, and persists its new `parent_id` and `sort_order`

### Requirement: Manual migrate popover for tasks and priorities
Unresolved `task` (`□`) and `priority` (`*`) entries (`open` or `doing`) SHALL expose a single hover/focus Move-to-day curved-arrow micro-action (`Move to tomorrow`) that opens a compact inline popover inside the drawer defaulting to tomorrow (`Today + 1`) with a date picker restricted to future dates (`min = Today + 1`). The daily log SHALL NOT render a "yesterday open tasks" review banner because unresolved tasks roll over automatically to Today.

#### Scenario: Manual migrate to tomorrow or chosen future date
- **WHEN** the user triggers the curved-arrow Move action on an unresolved `task` or `priority` entry and confirms Tomorrow or a valid future date
- **THEN** the original entry (and its nested subtree) is marked `migrated` (rendered muted with a subtle `moved` label) and a linked copy of the subtree is created on the target date
- **AND** triggering Undo move on a `migrated` entry deletes the target subtree and reopens the source subtree
