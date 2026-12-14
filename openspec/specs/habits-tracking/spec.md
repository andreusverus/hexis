# habits-tracking Specification

## Purpose

Manages habit definitions with 7-bit weekday frequency masks, date-scheduled filtering, binary daily completion toggling, and custom-frequency streak computation.

## Requirements

### Requirement: Habit CRUD and weekday bitmask filtering
The habits repository SHALL create, update, reorder, archive, and query habits using a 7-bit weekday `frequency_mask` (`1..127`, where `1 << getDay()` maps Sunday=`1` through Saturday=`64`), returning only active habits scheduled for a given date.

#### Scenario: Filter habits by weekday bitmask
- **WHEN** querying habits for a Monday (`dayBit = 2`) with a Daily habit (`127`) and a Weekend habit (`65`)
- **THEN** only the Daily habit is returned

#### Scenario: Archived habits excluded
- **WHEN** a habit has `is_archived = 1`
- **THEN** it is excluded from active daily habit queries

### Requirement: Binary completion toggle per date
The habits repository SHALL toggle completion for a `(habit_id, log_date)` pair by inserting a `habit_logs` row when absent or deleting it when present.

#### Scenario: Toggle habit completion on and off
- **WHEN** toggling an uncompleted habit for `2026-12-14`
- **THEN** a completion record is stored for `(habit_id, '2026-12-14')`, and toggling again removes that record

### Requirement: Custom-frequency streak calculation
The habits repository SHALL calculate each habit's current streak by counting consecutive scheduled days completed backwards from Today (or from Yesterday if Today is scheduled and not yet completed), skipping unscheduled days without breaking the streak.

#### Scenario: Unscheduled days do not break streak
- **WHEN** a Mon/Wed/Fri habit (`frequency_mask = 42`) is completed on Monday, Wednesday, and Friday, and queried on Saturday (unscheduled)
- **THEN** the calculated streak is `3`

#### Scenario: Pending Today preserves streak from Yesterday
- **WHEN** a Daily habit (`127`) was completed Yesterday and the two prior days, and Today is not yet completed
- **THEN** the calculated streak is `3`

#### Scenario: Missed scheduled day resets streak
- **WHEN** a Daily habit (`127`) was completed Today but missed Yesterday
- **THEN** the calculated streak is `1`

### Requirement: Nested Daily Habits check-in drawer
The Daily view SHALL keep the bullet log free of habit chrome and SHALL provide a full-height nested slide-over Habits drawer opened from the footer `done/total habits` button or `Alt + H`, and closed via its back button or `Esc` without collapsing the outer drawer. In Check-in mode, it SHALL list only active habits scheduled for the viewed date as vertical rows with a circle (`○`/`●`), habit name, and optional icon.

#### Scenario: Check-in list shows only habits scheduled for the viewed date
- **WHEN** the viewed date is a Monday and habits exist for Daily (`127`) and Weekend-only (`65`)
- **THEN** opening the Habits drawer shows only the Daily habit row in Check-in mode

#### Scenario: Empty check-in state still offers habit creation
- **WHEN** no active habit is scheduled for the viewed date
- **THEN** the Check-in view shows a compact empty message and an action button that opens Manage mode

### Requirement: Toggle habit completion from the Habits drawer
Clicking a habit row (or pressing `Space`/`Enter` while focused, with `ArrowUp`/`ArrowDown` navigation) SHALL toggle that habit's completion for the viewed date only, and the row SHALL immediately reflect the new state. Habits scheduled for other dates SHALL NOT be toggleable from Check-in mode.

#### Scenario: Toggle on a past viewed date
- **WHEN** the user views a past date, opens the Habits drawer, and clicks an incomplete habit row
- **THEN** completion is recorded for that viewed date, counts toward its streak as of that date, and the row shows the completed state (`●` + muted strikethrough)

#### Scenario: Toggle back off
- **WHEN** the user clicks a completed habit row for the viewed date
- **THEN** the completion record for that date is removed and the row returns to the unchecked style

### Requirement: Streak indicator on habit rows
Each habit row in Check-in mode SHALL display its current streak (consecutive scheduled days completed, per the existing streak calculation as of the viewed date) when the streak is greater than 0, and SHALL omit the streak indicator when it is 0.

#### Scenario: Streak shown after consecutive completions
- **WHEN** a Daily habit has been completed for the viewed date and the two preceding scheduled days
- **THEN** its row shows a streak indicator of `3`

#### Scenario: No streak indicator at zero
- **WHEN** a habit has no current streak as of the viewed date
- **THEN** its row shows only its checkbox, optional icon, and name

### Requirement: Habit Manage mode
Inside the nested Habits drawer, toggling `Manage` SHALL switch to a full-height flat list of all active habits regardless of weekday schedule, with multi-select checkboxes (for bulk schedule update or bulk delete) and in-place inline `Edit` (rename, `↑`/`↓` reorder, collapsible weekday chips, and `Delete`). Deleting one or more habits SHALL soft-delete them and display a 5-second `Undo (Ctrl+Z)` toast that restores the deleted habits and their completion history.

#### Scenario: Manage lists habits unscheduled for the viewed date
- **WHEN** the viewed date is a Monday and a Weekend-only habit exists
- **THEN** Manage mode lists the Weekend-only habit even though Check-in mode does not

#### Scenario: Delete removes habits with 5-second Undo
- **WHEN** the user deletes one or more habits in Manage mode and clicks Undo (or presses `Ctrl+Z`) within 5 seconds
- **THEN** the deleted habits disappear immediately on delete and return with their completion history intact on undo

#### Scenario: Bulk schedule update applies to multi-selected habits
- **WHEN** the user selects multiple habits in Manage mode, picks custom weekdays, and clicks Apply
- **THEN** all selected habits update to the chosen weekday mask and Check-in visibility refreshes immediately

### Requirement: Create habit with weekday frequency
Manage mode SHALL allow creating a habit by name with Daily (all seven days, mask `127`) as the default schedule and a collapsible `Custom` weekday picker for non-daily schedules. A habit SHALL NOT be created with an empty name or with no weekday selected.

#### Scenario: Create a daily habit
- **WHEN** the user enters a name with default weekdays and confirms
- **THEN** the habit is created scheduled for every day and appears in Check-in mode on the viewed date

#### Scenario: Create a Mon/Wed/Fri habit
- **WHEN** the user selects Monday, Wednesday, and Friday and confirms with a non-empty name
- **THEN** the habit is created with weekday mask `42` and appears in Check-in mode only on those weekdays

#### Scenario: Empty name or no weekdays is rejected
- **WHEN** the user confirms with an empty name or with every weekday deselected
- **THEN** no habit is created and the form remains editable

### Requirement: Edit habit frequency and identity
Editing a habit SHALL allow changing its name, icon/emoji, and weekday frequency while keeping its existing completion history. Saving an edit with an empty name or no weekday selected SHALL be rejected and SHALL leave the habit unchanged.

#### Scenario: Frequency edit keeps history
- **WHEN** the user changes a habit from Daily to weekdays-only
- **THEN** past completions still count toward the streak under the new schedule and the habit leaves weekend Check-in lists

### Requirement: Reorder habits
Manage mode SHALL allow reordering active habits; the new order SHALL be the order shown in Check-in mode on every date they are scheduled, and SHALL persist across restarts.

#### Scenario: Reorder persists to Check-in mode
- **WHEN** the user moves a habit above another in Manage mode
- **THEN** Check-in mode shows the moved habit first on its scheduled dates, including after restart
