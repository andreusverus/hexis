# edge-drawer-window Specification Delta

## MODIFIED Requirements

### Requirement: Drawer open and close transitions
Opening the drawer SHALL hide `pill`, position `drawer` on the configured monitor edge, show and focus `drawer`, and animate the `340px` card into view over `180ms`. Closing the drawer SHALL animate the card out over `150ms`, hide `drawer` once the transition completes (releasing OS focus to the previously active application), and show `pill`. The drawer header SHALL accept a center slot for view navigation (such as the Daily date navigator).

#### Scenario: User clicks the docked edge pill
- **WHEN** the user clicks the `pill` window while the drawer is closed
- **THEN** `pill` hides, `drawer` becomes visible and focused at the configured monitor edge, and the card slides in from that edge

#### Scenario: User closes the drawer via the Close button
- **WHEN** the user clicks the drawer Close button
- **THEN** the card slides out toward the docked edge, `drawer` hides after the transition finishes, and `pill` becomes visible again

#### Scenario: User presses Escape while the drawer is open
- **WHEN** `drawer` is open (pinned or unpinned) and the user presses `Esc` without an active inline edit or inline popover consuming the event
- **THEN** the drawer initiates its close transition and returns to the docked `pill` state

#### Scenario: Escape cancels inline edit or popover first
- **WHEN** an inline edit or inline popover inside the drawer handles `Esc` and calls `preventDefault()`
- **THEN** the drawer remains open and does not initiate its close transition
