# user-settings Specification

## Purpose
Defines persistent user preferences in `settings.json` (`tauri-plugin-store`), the slide-over `SettingsDrawer` UI, customizable global and in-drawer hotkeys, `S`/`M`/`L` font size presets, and curated 3-color tricolor theme presets.

## Requirements

### Requirement: Persistent user settings store
Hexis SHALL persist user preferences in `settings.json` via `tauri-plugin-store` with defaults `{ edge: "right", monitorIndex: 0, offsetYPercent: 50, launchOnBoot: false, globalShortcut: "Alt+Q", habitsShortcut: "Alt+H", settingsShortcut: "Alt+S", fontSize: "m", theme: "sand-blue" }` and SHALL hydrate them on application startup before showing windows.

#### Scenario: Startup hydrates saved preferences
- **WHEN** Hexis launches with previously saved preferences in `settings.json`
- **THEN** window placement, global shortcut, habits shortcut, font size, theme, and autostart state reflect the saved values

#### Scenario: Changing a setting persists immediately
- **WHEN** the user updates any preference in Settings
- **THEN** the updated value is saved to `settings.json` and applied live without restarting the application

### Requirement: Slide-over Settings drawer
The drawer header SHALL include a Settings gear icon button that toggles a full-height slide-over `SettingsDrawer` inside the `340px` card, and pressing `Esc` or clicking its back button SHALL close `SettingsDrawer` without collapsing the outer drawer.

#### Scenario: Opening and closing Settings drawer
- **WHEN** the user clicks the header Settings gear button
- **THEN** `SettingsDrawer` slides in over the Daily Log view
- **AND** pressing `Esc` or clicking the back button closes `SettingsDrawer` and returns to the Daily Log

### Requirement: Curated 3-color tricolor themes
Hexis SHALL provide 4 curated strict 3-color presets (`sand-blue` Charcoal/Sand/Blue default, `cream-amber` Obsidian/Cream/Amber, `fog-mint` Slate/Fog/Mint, and `ink-crimson` Paper/Ink/Crimson) and SHALL apply the selected palette across all surface, text, border, and accent tokens via CSS variables.

#### Scenario: Switching theme updates UI tokens live
- **WHEN** the user selects `cream-amber` in Settings
- **THEN** all background, text, border, and accent CSS tokens update immediately to the Obsidian/Cream/Amber palette

### Requirement: Font size presets
Hexis SHALL provide `S` (`13px`), `M` (`15px` default), and `L` (`17px`) font size presets that scale entry text and input typography cleanly within the `340px` drawer.

#### Scenario: Switching font size updates log typography
- **WHEN** the user selects `L` (`17px`) in Settings
- **THEN** journal entry content and quick-input text scale proportionally without overflowing the drawer width

### Requirement: Customizable global, habits, and settings hotkeys
Hexis SHALL allow recording custom modifier+key hotkeys for the global drawer toggle (default `Alt+Q`), the nested Habits drawer toggle (default `Alt+H`), and the Settings drawer toggle (default `Alt+S`), rejecting empty or conflicting bindings and allowing one-click reset to defaults.

#### Scenario: Rebinding global drawer hotkey
- **WHEN** the user records a new valid shortcut (such as `Ctrl+Shift+H`) for the global drawer toggle
- **THEN** the previous global shortcut is unregistered, the new shortcut is registered with the OS, and the footer hint updates to show the new shortcut

#### Scenario: Rejecting conflicting hotkey
- **WHEN** the user attempts to bind the Habits shortcut to the same key combination as the Global shortcut
- **THEN** the conflicting binding is rejected with an inline error and the previous binding remains active
