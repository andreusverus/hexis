# edge-drawer-window Specification

## Purpose

Defines the two-window (`pill` and `drawer`) floating edge shell, OS taskbar/Alt+Tab exclusion, multi-monitor work-area placement, slide transitions, pin toggle, and unpinned auto-collapse behavior for Hexis.

## Requirements

### Requirement: Two-window startup and visibility lifecycle
The application SHALL run with two frameless, transparent, shadowless (`shadow: false`), always-on-top windows (`pill` and `drawer`) that are excluded from the Windows taskbar, `Alt + Tab` switcher, and Windows 11 DWM rounded border (`DWMWA_BORDER_COLOR = DWMWA_COLOR_NONE`). On Windows, applying tool-window and borderless styles SHALL flush the non-client frame via `SetWindowPos` with `SWP_FRAMECHANGED` and SHALL execute before the `drawer` window is shown on startup so no default OS border renders on cold boot. On startup, `pill` SHALL be visible and docked flush to the configured monitor edge, while `drawer` SHALL be pre-warmed with click-through enabled (`set_ignore_cursor_events(true)`) and off-screen CSS card (`opacity: 0`).

#### Scenario: Application starts in docked pill state
- **WHEN** Hexis launches
- **THEN** the `pill` window is visible at the configured monitor edge with `36px` width and `84px` height
- **AND** the `drawer` window is hidden
- **AND** neither window appears in the Windows taskbar or `Alt + Tab` switcher

#### Scenario: First drawer open after cold boot has no OS frame border
- **WHEN** Hexis launches from cold boot and the user opens the drawer for the first time
- **THEN** Win32 `WS_EX_TOOLWINDOW`, borderless `GWL_STYLE`, `DWMWA_BORDER_COLOR = DWMWA_COLOR_NONE`, and `SWP_FRAMECHANGED` have already been applied before first display
- **AND** no default Windows window border or frame artifact is visible around the floating card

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

### Requirement: Pin state and auto-collapse on blur
The drawer SHALL support a Pin toggle in its header. When unpinned (default), losing window focus SHALL automatically close the drawer and restore `pill`. When pinned, losing window focus SHALL keep the drawer visible and open.

#### Scenario: Unpinned drawer loses focus
- **WHEN** `drawer` is open with Pin off and the user clicks another application
- **THEN** `drawer` automatically initiates its close transition and restores `pill`

#### Scenario: Pinned drawer loses focus
- **WHEN** the user enables Pin (highlighted in `#2E7CF6`) and clicks another application
- **THEN** `drawer` remains open and always-on-top

### Requirement: Multi-monitor work-area placement
Both `pill` and `drawer` SHALL be positioned using the target monitor's usable work area (excluding the Windows taskbar) and support left or right edge docking, configurable vertical offset percentage (`0..=100`), and height clamping (`min(680, workAreaHeight - 24)` for the drawer card container). If a requested monitor index is unavailable, placement SHALL fall back to the primary monitor.

#### Scenario: Placement respects taskbar work area
- **WHEN** the target monitor has a bottom taskbar reducing its work area height
- **THEN** `drawer` height is clamped to `min(680, workAreaHeight - 24)` and both `pill` and `drawer` stay completely inside the work area bounds

#### Scenario: Left and right edge mirroring
- **WHEN** placement edge is updated from `right` to `left`
- **THEN** `pill` docks flush to the left edge with inner corners rounded on the right side, `drawer` aligns to the left edge, and the slide animation enters from and exits to the left

#### Scenario: Disconnected monitor fallback
- **WHEN** placement targets a monitor index that no longer exists
- **THEN** placement falls back to the primary monitor without error

### Requirement: Placement and monitor IPC queries
The backend SHALL expose IPC commands to open, close, hide, and toggle the drawer, update pin state, update placement configuration, and list available monitors with their names, dimensions, and primary flag.

#### Scenario: Querying available monitors
- **WHEN** the frontend invokes `get_monitors`
- **THEN** the backend returns a non-empty list of connected displays with index, name, work-area bounds, and primary indicator

### Requirement: Pill progress sync
The `pill` window SHALL display compact task progress (`done/total`) and a `2px` `#2E7CF6` progress indicator along its inner edge, updating immediately when a `stats:updated` event is emitted.

#### Scenario: Task stats update while pill is docked
- **WHEN** a `stats:updated` event is emitted with `{ done: 3, total: 5 }`
- **THEN** the pill renders `3/5`
