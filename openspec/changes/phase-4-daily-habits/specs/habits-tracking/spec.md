# Spec Delta

## ADDED Requirements

### Requirement: Daily habit strip

The Daily view SHALL show a compact habit strip between the header and the bullet log, listing only active habits scheduled for the viewed date. Each habit SHALL appear as a compact pill showing its icon and name; completed habits SHALL use the checked Electric Blue style and unchecked habits the muted elevated style. A trailing `+` button SHALL open the Habit Manager.

#### Scenario: Strip shows only habits scheduled for the viewed date
- **WHEN** the viewed date is a Monday and habits exist for Daily (`127`) and Weekend-only (`65`)
- **THEN** only the Daily habit pill is shown

#### Scenario: Empty strip still offers habit creation
- **WHEN** no active habit is scheduled for the viewed date
- **THEN** the strip shows no pills and still shows the `+` button

### Requirement: Toggle habit completion from the strip

Clicking a habit pill SHALL toggle that habit's completion for the viewed date only, and the pill SHALL immediately reflect the new state. Habits scheduled for other dates SHALL NOT be toggleable from the strip.

#### Scenario: Toggle on a past viewed date
- **WHEN** the user views a past date and clicks an incomplete habit pill
- **THEN** completion is recorded for that viewed date, counts toward its streak as of that date, and the pill shows the checked style

#### Scenario: Toggle back off
- **WHEN** the user clicks a completed habit pill for the viewed date
- **THEN** the completion record for that date is removed and the pill returns to the unchecked style

### Requirement: Streak indicator on habit pills

Each habit pill SHALL display its current streak (consecutive scheduled days completed, per the existing streak calculation as of the viewed date) when the streak is greater than 0, and SHALL omit the streak indicator when it is 0.

#### Scenario: Streak shown after consecutive completions
- **WHEN** a Daily habit has been completed for the viewed date and the two preceding scheduled days
- **THEN** its pill shows a streak indicator of `3`

#### Scenario: No streak indicator at zero
- **WHEN** a habit has no current streak as of the viewed date
- **THEN** its pill shows only its icon and name

### Requirement: Inline Habit Manager

The Habit Manager SHALL be a compact inline popover within the drawer (no modal) listing all active habits regardless of weekday schedule, so habits not scheduled for the viewed date remain editable. Each entry SHALL support rename, icon/emoji edit, weekday frequency edit, reorder, and archive. Archived habits SHALL NOT appear in the manager or the strip.

#### Scenario: Manager lists habits unscheduled for the viewed date
- **WHEN** the viewed date is a Monday and a Weekend-only habit exists
- **THEN** the manager lists the Weekend-only habit even though the strip does not

#### Scenario: Archive removes the habit everywhere
- **WHEN** the user archives a habit in the manager
- **THEN** the habit disappears from the manager and from every date's strip, and its completion history is retained but unused

### Requirement: Create habit with weekday frequency

The Habit Manager SHALL allow creating a habit by name with an optional icon/emoji and a weekday frequency selection. The default frequency SHALL be Daily (all seven days, mask `127`). A habit SHALL NOT be created with an empty name or with no weekday selected.

#### Scenario: Create a daily habit
- **WHEN** the user enters a name, selects no weekdays, and confirms
- **THEN** the habit is created scheduled for every day and appears in the strip on the viewed date if scheduled that day

#### Scenario: Create a Mon/Wed/Fri habit
- **WHEN** the user selects Monday, Wednesday, and Friday and confirms with a non-empty name
- **THEN** the habit is created with weekday mask `42` and appears in the strip only on those weekdays

#### Scenario: Empty name or no weekdays is rejected
- **WHEN** the user confirms with an empty name or with every weekday deselected
- **THEN** no habit is created and the entry remains editable

### Requirement: Edit habit frequency and identity

Editing a habit SHALL allow changing its name, icon/emoji, and weekday frequency while keeping its existing completion history. Saving an edit with an empty name or no weekday selected SHALL be rejected and SHALL leave the habit unchanged.

#### Scenario: Frequency edit keeps history
- **WHEN** the user changes a habit from Daily to weekdays-only
- **THEN** past completions still count toward the streak under the new schedule and the habit leaves weekend strips

### Requirement: Reorder habits

The Habit Manager SHALL allow reordering active habits; the new order SHALL be the order shown in the strip on every date they are scheduled, and SHALL persist across restarts.

#### Scenario: Reorder persists to the strip
- **WHEN** the user moves a habit above another in the manager
- **THEN** the strip shows the moved habit first on its scheduled dates, including after restart
