# Spec Delta

## MODIFIED Requirements

### Requirement: Minimalist daily footer
The drawer footer (`34px` height) SHALL display the active date's task completion counter (`done/total tasks`) and a bordered habit trigger button (`done/total habits`, counting only habits scheduled for the viewed date, which toggles the nested Habits drawer) in monospace text alongside the `Alt+Q` shortcut hint.

#### Scenario: Footer reflects task completion count
- **WHEN** the active date has `3` done tasks out of `5` tasks (`open` + `done`)
- **THEN** the footer displays `3/5 tasks`

#### Scenario: Footer reflects habit completion count
- **WHEN** the viewed date has `2` completed habits out of `4` habits scheduled for that date
- **THEN** the footer displays `2/4 habits` next to the task counter

#### Scenario: Footer habit counter follows the viewed date
- **WHEN** the user navigates to another date with a different habit schedule
- **THEN** the habit counter recomputes from that date's scheduled habits and completions
