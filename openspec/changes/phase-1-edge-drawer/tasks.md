# Tasks

## 1. Window Configuration & Windows Crate Setup

- [x] 1.1 Update `src-tauri/tauri.conf.json` so `pill` starts with `"visible": true` and `drawer` starts with `"visible": false` while preserving frameless, transparent, `alwaysOnTop`, `skipTaskbar`, and `resizable: false` flags; verify `cargo check` in `src-tauri/` succeeds.
- [x] 1.2 Add the `windows` crate (scoped to `target.'cfg(windows)'.dependencies` with `Win32_Foundation`, `Win32_Graphics_Gdi`, `Win32_UI_WindowsAndMessaging`) in `src-tauri/Cargo.toml` and verify `cargo check` resolves and compiles cleanly.

## 2. Win32 Interop & Multi-Monitor Work-Area Math (`src-tauri/src/win32.rs`)

- [x] 2.1 Write unit tests first (TDD RED) in `src-tauri/src/win32.rs` covering `compute_pill_rect`, `compute_drawer_rect` (left/right edges, vertical offset clamping `0..=100`, drawer height clamping to `min(680, workAreaHeight - 24)`, DPI scaling, and invalid monitor fallback to primary), then implement the pure geometry structs and functions (TDD GREEN) and verify `cargo test` passes.
- [x] 2.2 Implement `#[cfg(target_os = "windows")]` `apply_tool_window_style(hwnd)` (`WS_EX_TOOLWINDOW`, stripping `WS_EX_APPWINDOW`) and `enumerate_monitors()` (`EnumDisplayMonitors` + `GetMonitorInfoW` returning `rcWork` and primary flag), plus safe non-Windows fallbacks; verify `cargo check` and `cargo test` pass.

## 3. Drawer State, IPC Commands & OS Integration (`commands.rs` & `lib.rs`)

- [x] 3.1 Write unit tests first (TDD RED) for drawer state transition helpers in `src-tauri/src/commands.rs` (open/close/toggle state machine, `is_closing` guard against stale `hide_drawer`, blur ignore when pinned or within debounce window, placement reset defaults), then implement `AppState` and Tauri IPC commands (`open_drawer`, `close_drawer`, `hide_drawer`, `toggle_drawer`, `set_pinned`, `update_placement`, `get_monitors`) and verify `cargo test` passes.
- [x] 3.2 Wire `src-tauri/src/lib.rs` setup hook: register `AppState` and IPC commands, apply `WS_EX_TOOLWINDOW` and initial `rcWork` placement to `pill` and `drawer`, attach `WindowEvent::Focused(false)` auto-collapse on `drawer`, register global shortcut `Alt + J` (logging errors without panicking), and build the system tray icon (`Open Hexis (Alt+J)`, `Reset Position`, `Quit`, left-click toggle); verify `cargo check` and `cargo test` pass.

## 4. Frontend Pill & Animated Drawer Shell (`src/`)

- [x] 4.1 Write unit tests first (TDD RED) in `src/lib/__tests__/pillStats.test.ts` for pill progress percentage calculation (`0/0`, partial, complete, over-range clamping), then implement `src/lib/pillStats.ts` and update `src/components/PillApp.tsx` to invoke `open_drawer` on click, listen to `stats:updated` and `placement:updated` (mirroring border radius and `2px` `#2E7CF6` accent bar for left vs. right edge); verify `pnpm test` passes.
- [x] 4.2 Create `src/components/DrawerShell.tsx` and wire it in `src/App.tsx`: render the `340px` floating card inside the `364px` viewport (`12px` edge margin, `180ms` open / `150ms` close slide transitions with `transitionend` + `180ms` fallback invoking `hide_drawer`), Header with Pin toggle (`#2E7CF6` active) and Close button, `Esc` dismiss (whether pinned or unpinned), and `drawer:open` / `drawer:close` / `placement:updated` listeners; verify `pnpm tsc --noEmit` and `pnpm build` pass.

## 5. End-to-End Verification & Roadmap Update

- [x] 5.1 Run full verification suite (`pnpm test`, `pnpm tsc --noEmit`, `pnpm build`, and `cargo check` + `cargo test` in `src-tauri/`) and confirm all checks pass cleanly.
- [x] 5.2 Update Phase 1 checkboxes in `ROADMAP_AND_STATUS.md` once implementation is complete and verified.

## Workflow follow-up

- Run `/ponytail-review` before archiving the Phase 1 change.
- Verify live Windows behavior (`Alt + J`, `Alt + Tab` exclusion, blur auto-collapse, tray `Reset Position`) via `pnpm tauri dev`.
- Archive `phase-1-edge-drawer` via `/openspec-archive-change` after review.
