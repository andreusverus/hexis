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
