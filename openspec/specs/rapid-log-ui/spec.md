# rapid-log-ui Specification

## Purpose
Defines the interactive Daily Bullet Journal Rapid Log user interface inside the Hexis drawer, including date navigation, smart quick-input capture, recursive multi-level entry rendering, inline editing, keyboard and drag reordering, manual migrate/schedule popovers, delete undo toast, and footer task summary.

## Requirements

### Requirement: Daily date navigation
The drawer header SHALL display the active date formatted as uppercase `DDD · MMM DD` (for example, `MON · DEC 14`) with previous-day and next-day navigation buttons and a click-to-Today action on the date label.

#### Scenario: Navigate to previous and next day
- **WHEN** the user clicks the previous-day or next-day arrow in the date header
- **THEN** the active date shifts by `-1` or `+1` day and the rapid log refreshes for that date

#### Scenario: Jump back to Today
- **WHEN** the user is viewing another date and clicks the date label
- **THEN** the active date resets to the current local date and the rapid log refreshes

### Requirement: Smart quick-input bar with auto-focus
The drawer SHALL render a bottom quick-input bar (`44px` height) that auto-focuses whenever the drawer opens, displays a live signifier/type preview (`□`, calendar icon, `—`, `*`, `!`) as prefixes are typed, and commits an entry on `Enter` while retaining focus.

#### Scenario: Drawer open focuses quick-input bar
- **WHEN** the drawer receives the `drawer:open` event
- **THEN** keyboard focus moves to the quick-input text field

#### Scenario: Live prefix conversion and submission
- **WHEN** the user types `* - Call Alice` in the quick-input bar and presses `Enter`
- **THEN** typing `* ` and `- ` consumes those prefixes into the left symbol preview (`*` and `—`) so no duplicate prefix characters remain in the text field
- **AND** pressing `Backspace` on an empty input reverts the active type or signifier
- **AND** pressing `Enter` adds a priority note to the active date, resets the input and signifiers, and keeps focus in the quick-input bar

#### Scenario: Empty or prefix-only input is ignored
- **WHEN** the user presses `Enter` with only whitespace or prefixes (`* - `)
- **THEN** no entry is created

### Requirement: Recursive multi-level entry tree and Ryder Carroll symbols
The rapid log SHALL render entries recursively with `16px` indentation per nesting depth, `1px` vertical guide lines for nested levels, collapsible parent toggles when children exist, and exact symbols (`□` open task, `☑` done task, `>` migrated, `<` scheduled, calendar icon event, `—` note, `*` priority, `!` inspiration).

#### Scenario: Toggle task completion from symbol click
- **WHEN** the user clicks the `□` symbol of an open task (or `☑` of a done task)
- **THEN** the task toggles between `open` (`□`) and `done` (`☑`) with muted strikethrough styling on done tasks

#### Scenario: Collapse and expand parent entry
- **WHEN** the user clicks the collapse toggle on an entry that has children
- **THEN** its descendant rows toggle visibility and persist `is_collapsed`

### Requirement: Entry content length limit and long-text collapse
Entry content SHALL be capped at `280` characters in both quick-input and inline editing (showing a compact `len/280` counter in quick-input at `200+` characters), and entries exceeding `70` characters SHALL clamp to 2 lines in the list with an inline `more` / `less` toggle.

#### Scenario: Clamping and collapsing long entry content
- **WHEN** an entry exceeds `70` characters
- **THEN** it renders clamped to 2 lines with a `more` toggle that expands/collapses the full text on click
- **AND** input beyond `280` characters is rejected or clamped

### Requirement: Inline editing and keyboard navigation
Entry rows SHALL support `ArrowUp` / `ArrowDown` focus navigation between visible rows and the quick-input bar, `/` (when not editing text) to jump focus to the quick-input bar, `Space` to toggle task completion, `Enter` to start inline auto-growing textarea editing (`Enter` saves, `Esc` cancels without closing the drawer), `Shift+Enter` to open an inline nested child input under the focused row (supporting `*`, `!`, `-`, `o` prefixes; `Enter` creates and selects the new child, `Esc` cancels), `ArrowLeft` / `ArrowRight` / `C` to collapse/expand/toggle parent rows, and `Delete` / `Backspace` to remove the focused row, while preserving row focus after every action.

#### Scenario: Keyboard list navigation and task toggle
- **WHEN** the user presses `ArrowUp` from the quick-input bar, navigates with `ArrowUp`/`ArrowDown`, and presses `Space` on a task row
- **THEN** focus moves through visible entry rows and `Space` toggles the focused task between `open` (`□`) and `done` (`☑`)

#### Scenario: Inline edit save and cancel
- **WHEN** the user clicks an entry's text or presses `Enter` to edit inline, modifies it, and presses `Enter`
- **THEN** the updated content is saved and row focus is restored
- **AND** pressing `Esc` during inline editing discards changes and exits edit mode without collapsing the drawer

### Requirement: Keyboard type cycling, nesting, and reordering
Focused entry rows SHALL support `Shift+ArrowLeft` / `Shift+ArrowRight` to cycle open entry type (`task` ↔ `priority` ↔ `inspiration` ↔ `event` ↔ `note`), `*` / `!` to toggle between priority/inspiration and `task`, `Tab` / `Shift+Tab` multi-level indent/outdent, and `Alt+ArrowUp` / `Alt+ArrowDown` sibling reordering, while preserving row focus after each operation. Open `priority` (`*`) tasks SHALL pin to the top of their sibling list and unpin when marked `done` (`☑`).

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
Entry rows SHALL support dragging an entry onto another sibling in the same parent group to reorder it before or after the drop target.

#### Scenario: Reorder siblings via drag and drop
- **WHEN** the user drags an entry row and drops it above or below another sibling in the same parent group
- **THEN** the entry moves to the dropped position and persists its new `sort_order`

### Requirement: Manual migrate popover for tasks and priorities
Open `task` (`□`) and `priority` (`*`) entries SHALL expose a single hover/focus Move-to-day curved-arrow micro-action (`Move to tomorrow`) that opens a compact inline popover inside the drawer defaulting to tomorrow (`Today + 1`) with a date picker restricted against past dates (`min = Today + 1` on today/future views, `min = Today` on past views).

#### Scenario: Manual migrate to tomorrow or chosen future date
- **WHEN** the user triggers the curved-arrow Move action on an open `task` or `priority` entry and confirms Tomorrow (or Today on a past view) or a valid future date
- **THEN** the original entry (and its nested subtree) is marked `migrated` (rendered muted with a subtle `moved` label) and a linked copy of the subtree is created on the target date
- **AND** triggering Undo move on a `migrated` entry deletes the target subtree and reopens the source subtree

### Requirement: Delete with 5-second undo toast and Ctrl+Z
Deleting an entry SHALL remove it immediately and show a non-intrusive bottom `UndoToast` for `5` seconds; clicking Undo or pressing `Ctrl+Z` within that window SHALL restore the deleted subtree.

#### Scenario: Undo deletion within 5 seconds
- **WHEN** the user deletes an entry and clicks Undo or presses `Ctrl+Z` before the `5` second timer expires
- **THEN** the deleted entry and its descendants are restored and the toast dismisses

### Requirement: Minimalist daily footer
The drawer footer (`34px` height) SHALL display the active date's task completion counter (`done/total tasks`) and a bordered habit trigger button (`done/total habits`, counting only habits scheduled for the viewed date, which toggles the nested Habits drawer) in monospace text alongside the active global drawer shortcut hint (default `Alt+Q`).

#### Scenario: Footer reflects task completion count
- **WHEN** the active date has `3` done tasks out of `5` tasks (`open` + `done`)
- **THEN** the footer displays `3/5 tasks`

#### Scenario: Footer reflects habit completion count
- **WHEN** the viewed date has `2` completed habits out of `4` habits scheduled for that date
- **THEN** the footer displays `2/4 habits` next to the task counter

#### Scenario: Footer habit counter follows the viewed date
- **WHEN** the user navigates to another date with a different habit schedule
- **THEN** the habit counter recomputes from that date's scheduled habits and completions

#### Scenario: Footer shortcut hint follows custom global hotkey
- **WHEN** the user rebinds the global drawer hotkey from `Alt+Q` to `Ctrl+Shift+H`
- **THEN** the footer hint updates to `Ctrl+Shift+H`
