# Spec Delta

## MODIFIED Requirements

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
