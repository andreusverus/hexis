# os-integration Specification

## Purpose

Defines Windows OS-level summon and recovery mechanisms for Hexis: the system-wide `Alt + Q` toggle shortcut and the system tray icon with its context menu.

## Requirements

### Requirement: Global shortcut toggle
Hexis SHALL register the configured global drawer toggle shortcut (default `Alt + Q`) on startup and SHALL support dynamically unregistering the previous shortcut and registering a new shortcut when updated in settings. Pressing the active shortcut from any application SHALL toggle the drawer: opening and focusing it when closed, or closing it (even if pinned) when open.

#### Scenario: Pressing Alt+Q while another app is focused
- **WHEN** Hexis is collapsed to `pill` with the default shortcut and the user presses `Alt + Q`
- **THEN** `pill` hides and `drawer` opens, takes keyboard focus, and slides into view

#### Scenario: Pressing Alt+Q while drawer is open
- **WHEN** `drawer` is open (pinned or unpinned) with the default shortcut and the user presses `Alt + Q`
- **THEN** `drawer` initiates its close transition and returns to the docked `pill` state

#### Scenario: Updating global shortcut live
- **WHEN** the user saves a new global shortcut in Settings
- **THEN** the old shortcut stops toggling Hexis and the new shortcut toggles the drawer immediately

### Requirement: System tray icon and menu
Hexis SHALL display a system tray icon with a menu containing `Open Hexis`, `Reset Position`, and `Quit`. Left-clicking the tray icon SHALL toggle or open the drawer.

#### Scenario: Selecting Open Hexis from tray menu
- **WHEN** the user selects `Open Hexis` from the tray menu
- **THEN** the drawer opens and receives focus

#### Scenario: Selecting Reset Position from tray menu
- **WHEN** the user selects `Reset Position` from the tray menu
- **THEN** placement resets to the primary monitor's right edge at `50%` vertical offset and repositions both `pill` and `drawer` immediately

#### Scenario: Selecting Quit from tray menu
- **WHEN** the user selects `Quit` from the tray menu
- **THEN** the application exits cleanly

### Requirement: Launch on startup toggle
Hexis SHALL support enabling or disabling Windows launch-on-boot via `tauri-plugin-autostart` from Settings and persisting the preference in `settings.json`.

#### Scenario: Toggling launch on boot in Settings
- **WHEN** the user enables Launch on startup in Settings
- **THEN** the OS autostart entry is enabled via `tauri-plugin-autostart` and `launchOnBoot: true` is persisted in `settings.json`
