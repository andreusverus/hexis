# Proposal

## Why

Hexis currently boots as a static placeholder window with no edge docking, no OS-level window hiding from `Alt + Tab`, and no global summon/dismiss lifecycle. Implementing Phase 1 establishes the core lightweight Windows two-window (`pill` + `drawer`) shell, multi-monitor work-area positioning, and OS integration (`Alt + J` global shortcut, system tray, and blur auto-collapse) so all subsequent journal and habit phases build inside a snappy, production-grade floating drawer.

## What Changes

- Configure `pill` (28×84, visible on startup) and `drawer` (364×680, hidden on startup) windows in `src-tauri/tauri.conf.json` as frameless, transparent, always-on-top, and `skipTaskbar` windows.
- Add `src-tauri/src/win32.rs` using the official `windows` crate on Windows to apply `WS_EX_TOOLWINDOW` (and strip `WS_EX_APPWINDOW`) on both window HWNDs, query monitor work areas (`rcWork`), and provide pure Rust positioning/clamping math tested via `cargo test`.
- Add `src-tauri/src/commands.rs` implementing Tauri IPC commands: `open_drawer`, `close_drawer`, `hide_drawer`, `toggle_drawer`, `set_pinned`, `update_placement`, and `get_monitors`, backed by shared Rust state for drawer visibility, pin status, and placement configuration.
- Register the global shortcut `Alt + J` and a system tray icon (`Open Hexis (Alt+J)`, `Reset Position`, `Quit`) in `src-tauri/src/lib.rs`, plus a `WindowEvent::Focused(false)` listener on `drawer` that auto-collapses when unpinned.
- Build `src/components/DrawerShell.tsx` and update `src/components/PillApp.tsx` and `src/App.tsx` with `180ms` open / `150ms` close CSS slide transitions (supporting left and right edge docking), Pin toggle (`#2E7CF6` when active), `Esc` dismiss (whether pinned or unpinned), and `stats:updated` event listening on the pill.

## Capabilities

### New Capabilities

- `edge-drawer-window`: Two-window (`pill` + `drawer`) lifecycle, Win32 `WS_EX_TOOLWINDOW` exclusion from `Alt + Tab`, multi-monitor `rcWork` edge placement, CSS slide animations, pin state, unpinned blur auto-collapse, and `Esc` dismiss.
- `os-integration`: Global `Alt + J` drawer toggle shortcut and system tray menu (`Open Hexis (Alt+J)`, `Reset Position`, `Quit`) for reliable summon and monitor-disconnect recovery.

### Modified Capabilities

<!-- None: first OpenSpec change in repository. -->

## Impact

- **Rust Backend (`src-tauri/`)**:
  - `Cargo.toml`: add `windows` crate (Windows target only) with `Win32_Foundation`, `Win32_Graphics_Gdi`, and `Win32_UI_WindowsAndMessaging` features.
  - `tauri.conf.json`: flip initial visibility (`pill` visible, `drawer` hidden) and verify frameless/transparent/alwaysOnTop/skipTaskbar settings.
  - New modules: `src-tauri/src/win32.rs`, `src-tauri/src/commands.rs`, and `src-tauri/src/state.rs` (or state struct inside `commands.rs` / `lib.rs` to stay minimal).
  - `src-tauri/src/lib.rs`: setup hook for Win32 styles, initial positioning, tray menu, global shortcut, blur event handler, and IPC command registration.
- **Frontend (`src/`)**:
  - `src/components/PillApp.tsx`: wire click → `open_drawer`, listen for `stats:updated` and placement edge side (mirrored border radius / progress bar for left vs. right edge).
  - `src/components/DrawerShell.tsx`: new animated 340px card shell handling `drawer:open` / `drawer:close` events, `transitionend` → `hide_drawer`, Pin toggle → `set_pinned`, Close button, and `Esc` key handler.
  - `src/App.tsx`: mount `DrawerShell` with Phase 1 placeholder body ready for Phase 3/4 content.
- **Out of Scope**: SQLite persistence (Phase 2), Bullet Journal entries (Phase 3), Habits (Phase 4), Settings UI persistence via `tauri-plugin-store` (Phase 5 — Phase 1 uses in-memory defaults with `update_placement` ready for Phase 5).
