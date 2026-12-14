# os-integration Specification

## Purpose

Defines Windows OS-level summon and recovery mechanisms for Hexis: the system-wide `Alt + J` toggle shortcut and the system tray icon with its context menu.

## Requirements

### Requirement: Global shortcut toggle
Hexis SHALL register the system-wide shortcut `Alt + J` on startup. Pressing `Alt + J` from any application SHALL toggle the drawer: opening and focusing it when closed, or closing it (even if pinned) when open.

#### Scenario: Pressing Alt+J while another app is focused
- **WHEN** Hexis is collapsed to `pill` and the user presses `Alt + J`
- **THEN** `pill` hides and `drawer` opens, takes keyboard focus, and slides into view

#### Scenario: Pressing Alt+J while drawer is open
- **WHEN** `drawer` is open (pinned or unpinned) and the user presses `Alt + J`
- **THEN** `drawer` initiates its close transition and returns to the docked `pill` state

### Requirement: System tray icon and menu
Hexis SHALL display a system tray icon with a menu containing `Open Hexis (Alt+J)`, `Reset Position`, and `Quit`. Left-clicking the tray icon SHALL toggle or open the drawer.

#### Scenario: Selecting Open Hexis from tray menu
- **WHEN** the user selects `Open Hexis (Alt+J)` from the tray menu
- **THEN** the drawer opens and receives focus

#### Scenario: Selecting Reset Position from tray menu
- **WHEN** the user selects `Reset Position` from the tray menu
- **THEN** placement resets to the primary monitor's right edge at `50%` vertical offset and repositions both `pill` and `drawer` immediately

#### Scenario: Selecting Quit from tray menu
- **WHEN** the user selects `Quit` from the tray menu
- **THEN** the application exits cleanly
