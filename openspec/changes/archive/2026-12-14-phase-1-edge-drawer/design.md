# Design

## Context

See [proposal.md](./proposal.md) for motivation and scope. Currently, `src-tauri/tauri.conf.json` defines `drawer` (`visible: true`) and `pill` (`visible: false`) with no Win32 styles, no positioning, no IPC commands, no global shortcut, and no tray menu. `src/App.tsx` and `src/components/PillApp.tsx` render static placeholders.

Key architectural constraints from `docs/TECH_STACK_AND_ARCHITECTURE.md` and `docs/UI_DESIGN_HEXIS.md`:
- Never animate transparent WebView2 window resizing via Win32 `SetWindowPos`. Keep `pill` (`28x84`) and `drawer` (`364` wide × clamped height) as two pre-warmed transparent windows and animate only the inner `340px` card with CSS `transform` and `opacity`.
- Both windows must set `WS_EX_TOOLWINDOW` and strip `WS_EX_APPWINDOW` on Windows so they never appear in `Alt + Tab` or Task View.
- All pure math (work-area clamping, edge coordinate computation, pill progress clamping) must be unit-tested via strict RED–GREEN–REFACTOR (`cargo test` and `pnpm test`).

## Goals / Non-Goals

**Goals:**
- Reliable two-window (`pill` ↔ `drawer`) open/close/toggle lifecycle without flicker or stuck focus.
- DPI-aware multi-monitor work-area (`rcWork`) positioning in physical pixels with pure-Rust math helpers that compile and test on any OS.
- Minimal Rust state (`Mutex<DrawerState>`) driving blur auto-collapse, pin status, and placement without extra dependencies.
- Clean 60–30–10 minimalist `DrawerShell` and `PillApp` honoring left/right edge mirroring and `180ms`/`150ms` transitions.

**Non-Goals:**
- Persisting placement/pin settings to `tauri-plugin-store` (Phase 5 owns `SettingsPanel` and store persistence; Phase 1 uses sane in-memory defaults: primary monitor, `right` edge, `50%` vertical offset, unpinned).
- Database, journal entries, or habit strip UI (Phases 2–4).
- Dragging the pill to reposition (placement updates happen via `update_placement` IPC and tray `Reset Position`).

## Decisions

### 1. Rust State & Module Layout
Keep backend code in three focused modules under `src-tauri/src/`:
- `win32.rs`: Pure geometry types (`WorkArea`, `EdgeSide`, `PlacementConfig`, `WindowRect`, `MonitorInfo`) and coordinate math (`compute_pill_rect`, `compute_drawer_rect`) compiled unconditionally so `cargo test` runs everywhere, plus `#[cfg(target_os = "windows")]` functions (`apply_tool_window_style`, `enumerate_monitors`) using the `windows` crate (`EnumDisplayMonitors`, `GetMonitorInfoW`, `GetWindowLongPtrW`/`SetWindowLongPtrW` with `GWL_EXSTYLE`).
- `commands.rs`: Shared `AppState` (`Mutex<DrawerState>` holding `is_open`, `is_closing`, `is_pinned`, `placement`) and Tauri commands (`open_drawer`, `close_drawer`, `hide_drawer`, `toggle_drawer`, `set_pinned`, `update_placement`, `get_monitors`), plus helper functions `open_drawer_inner`, `close_drawer_inner`, `toggle_drawer_inner`, and `apply_placement` shared with the tray menu, global shortcut, and blur listener.
- `lib.rs`: Wires `AppState`, `setup` hook (apply `WS_EX_TOOLWINDOW` to both windows, initial placement, tray icon & menu, `Alt + J` global shortcut, `drawer` blur listener), and `invoke_handler`.

*Alternative considered:* Storing pin state only in Zustand and asking frontend on blur. Rejected because blur arrives synchronously on the Rust event loop and an async round-trip to WebView2 introduces race conditions and flicker.

### 2. Two-Step Close Handshake (`drawer:close` → `hide_drawer`)
When closing (`close_drawer`, blur when unpinned, `Esc`, or `Alt + J` when open):
1. Rust sets `is_closing = true` and emits `drawer:close` to `drawer`.
2. `DrawerShell` transitions its card to the off-edge transform (`translateX(100%)` for right edge, `translateX(-100%)` for left edge) over `150ms`.
3. On `transitionend` (with a `180ms` safety timeout fallback in case `transitionend` is skipped), `DrawerShell` invokes `hide_drawer`.
4. `hide_drawer` checks that the drawer is still closing (not reopened mid-animation), hides `drawer`, shows `pill`, and sets `is_open = false, is_closing = false`.

*Alternative considered:* Sleeping 150ms in a Rust thread before hiding. Rejected because if the user hits `Alt + J` mid-close or CSS duration changes, a blind timer desyncs; the `is_closing` guard + frontend callback with a short safety timeout is deterministic.

### 3. Opening Focus & Blur Debounce
When `open_drawer` runs:
1. Set `is_open = true`, `is_closing = false`, record `opened_at = Instant::now()`.
2. Apply current placement to `drawer`, hide `pill`, `drawer.show()`, `drawer.set_focus()`, and emit `drawer:open` with `{ edge, isPinned }` (so `DrawerShell` always knows its active edge and pin state).
3. In `WindowEvent::Focused(false)` on `drawer`: ignore blur if `is_pinned == true`, `!is_open`, `is_closing`, or `opened_at.elapsed() < Duration::from_millis(120)` (prevents spurious Windows focus bounce during `show()`/`set_focus()`). Otherwise trigger `close_drawer_inner`.

### 4. Physical Pixel Positioning via `rcWork`
`EnumDisplayMonitors` + `GetMonitorInfoW` returns `rcWork` in physical pixels (already excluding the Windows taskbar on every monitor). `compute_pill_rect` and `compute_drawer_rect` take `WorkArea` (physical pixels) and `scale_factor` (`f64`, obtained from Tauri's monitor or `1.0` fallback) to convert logical target sizes (`28×84` for pill; `364 × min(680, work_height_logical - 24)` for drawer) into exact `PhysicalPosition` and `PhysicalSize`.
- Right edge: `x = work.right - width`
- Left edge: `x = work.left`
- Vertical offset (`offset_y_percent` clamped to `0.0..=100.0`): `y = work.top + round((available_height) * percent / 100.0)`, clamped to `[work.top, work.bottom - height]`.

### 5. Frontend Shell (`DrawerShell.tsx` & `PillApp.tsx`)
- `DrawerShell.tsx`: Renders the `340px` floating card inside the `364px` transparent viewport (`justify-end` for right edge, `justify-start` for left edge, `p-3` = 12px margin). Listens for `drawer:open`, `drawer:close`, and `placement:updated` events. Exposes Header (Hexis title/slot, Pin button using `lucide-react` `Pin` icon turning `#2E7CF6` when pinned, Close button using `X`), children body, and Footer slot. Listens for `Escape` key to invoke `close_drawer` whether pinned or unpinned.
- `PillApp.tsx`: Click invokes `open_drawer`. Listens for `stats:updated` (`{ done, total }`) and `placement:updated` (`{ edge }`) to mirror `rounded-l-[10px]` / `rounded-r-[10px]` and inner-edge `2px` `#2E7CF6` progress bar. Uses a tiny pure helper (`src/lib/pillStats.ts` or inline tested helper) for progress percentage clamping (`0..=100`).

## Risks / Trade-offs

- **Windows `SetForegroundWindow` focus stealing restriction** → Tauri's `window.set_focus()` from a global shortcut or tray click works reliably when the app has an active hook/tray interaction; if Windows still flashes instead of focusing in rare UAC/elevated-app scenarios, the drawer remains `alwaysOnTop` and clickable.
- **`transitionend` not firing (reduced motion or rapid toggle)** → `DrawerShell` pairs `onTransitionEnd` with a `180ms` fallback `setTimeout` cleared on open/unmount, and Rust `hide_drawer` guards with `if !state.is_closing { return Ok(()); }` so a stale callback can never hide a newly reopened drawer.
- **Monitor unplugged while running** → `apply_placement` always validates `monitor_index` against the live monitor list and falls back to the primary monitor; tray `Reset Position` also resets to primary monitor right edge at 50%.
- **Global shortcut conflict (`Alt + J` already bound by another app)** → Log the registration error via `eprintln!` rather than panicking so the app still launches cleanly with pill and tray access.
