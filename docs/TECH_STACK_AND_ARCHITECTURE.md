# Tech Stack & System Architecture — Hexis

**Architecture:** Tauri v2 (Rust + Windows Edge WebView2) + React/TypeScript + Tailwind CSS + Local SQLite.

---

## 1. Core Stack Decisions

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Desktop Shell** | **Tauri v2** (Rust) | ~3–8 MB installer, ~30–55 MB idle RAM via native Windows Edge WebView2. |
| **Frontend Framework** | **React 19 + TypeScript + Vite** | Fast iteration, strict typing, reliable ecosystem for drag-and-drop & tree rendering. |
| **Styling & Icons** | **Tailwind CSS v4 + Lucide React** | Zero-runtime CSS utility tokens matching the 60–30–10 Charcoal/Sand/Blue palette. |
| **State Management** | **Zustand** | Minimal boilerplate for syncing active date, collection view, drawer open/pin state, and optimistic UI updates. |
| **Local Database** | **SQLite** via `tauri-plugin-sql` (sqlite) | Local-first relational persistence for nested entries, migrations, and habit logs. |
| **App Preferences** | `tauri-plugin-store` | Lightweight JSON key-value store for window placement, edge side, pin preference, and hotkey. |
| **OS Integration** | `tauri-plugin-global-shortcut`, `tauri-plugin-autostart`, Tauri Tray API, `windows` Rust crate | System-wide `Alt + Q`, launch on boot, tray menu, and Win32 `WS_EX_TOOLWINDOW` + multi-monitor work area math. |
| **Package Manager** | **pnpm** | Fast, disk-efficient dependency management. |

---

## 2. Windows Two-Window Architecture (Critical)

Animating a transparent WebView2 window's width on Windows via `SetWindowPos` causes visible frame stutter and border artifacts. Hexis solves this using **two separate pre-warmed Tauri windows**:

### Window 1: `pill` (Docked Edge Tab)
- **Dimensions:** `36px` wide × `84px` tall (transparent, frameless, `decorations: false`, `alwaysOnTop: true`, `skipTaskbar: true`, `resizable: false`).
- **Position:** Snapped flush to the configured monitor's left or right work-area edge at the configured vertical offset.
- **Role:** Shows compact task progress (`3/5`) and grip dot. Clicking it calls the Rust command `open_drawer`.

### Window 2: `drawer` (Floating Edge Drawer)
- **Dimensions:** `Compact` default `364px` wide × `65%` `workAreaHeight` (`[460px, 720px]`), or `Large` `680px` wide × `80%` `workAreaHeight` (`[520px, 920px]`), both clamped to `workArea - 24px` (`transparent: true`, `decorations: false`, `alwaysOnTop: true`, `skipTaskbar: true`, `visible: false` on startup).
- **Layout:** Contains a fluid floating card (`340px` Compact / `656px` Large) with `12px` margin from the screen edge so subtle borders/shadows never clip.
- **Animation:**
  - When `open_drawer` is invoked: Rust captures the previous foreground HWND, positions the window only if bounds changed, disables click-through (`set_ignore_cursor_events(false)`), focuses `drawer`, emits `drawer:open`, and CSS slides the card in (`translateX(100%)` → `translateX(0)` over `180ms cubic-bezier(0.16, 1, 0.3, 1)`).
  - When closing: Rust emits `drawer:close`, CSS slides out (`150ms`), and after transition completes, frontend calls `hide_drawer` which keeps the WebView2 surface warm (`set_ignore_cursor_events(true)` instead of `ShowWindow(SW_HIDE)` to avoid white-flash repaints) and restores focus to the previous foreground app if `drawer` still holds focus.
- **Auto-Collapse on Blur:** Listen to `tauri::WindowEvent::Focused(false)` on the `drawer` window. If `is_pinned == false`, trigger close automatically.

### Win32 Interop (`src-tauri/src/win32.rs`)
Use the official `windows` crate on `#[cfg(target_os = "windows")]` to:
1. Apply `WS_EX_TOOLWINDOW` (and strip `WS_EX_APPWINDOW`) on both `pill` and `drawer` HWNDs so neither appears in `Alt + Tab` or Task View.
2. Disable Windows 11 DWM rounded corners and 1px frame border (`DWMWA_WINDOW_CORNER_PREFERENCE = DWMWCP_DONOTROUND`, `DWMWA_BORDER_COLOR = DWMWA_COLOR_NONE`, paired with `shadow: false` and transparent WebView2 `Color(0, 0, 0, 0)`).
3. Query the exact monitor **work area** (`MonitorFromPoint` / `GetMonitorInfoW` → `rcWork`) so the drawer respects the Windows taskbar height and DPI scaling across multi-monitor setups.
4. Capture and restore the previous foreground HWND (`GetForegroundWindow` / `SetForegroundWindow`) when closing via keyboard or button.

---

## 3. IPC & Event Flow

### Rust Commands (`src-tauri/src/commands.rs`)
- `open_drawer()` — Hides `pill`, shows & focuses `drawer`, emits `drawer:open`.
- `close_drawer()` — Emits `drawer:close`; once hidden, shows `pill`.
- `toggle_drawer()` — Bound to global shortcut `Alt + Q`.
- `set_pinned(pinned: bool)` — Updates Rust-side atomic pin state used by blur listener.
- `update_placement(config: PlacementConfig)` — Repositions `pill` and `drawer` on chosen monitor (`left`/`right`, `offset_y_percent`).
- `get_monitors()` — Returns available displays for the Settings selector.

### Cross-Window Sync
- When tasks are completed or added in `drawer`, emit a lightweight Tauri event `stats:updated` (`{ done: number, total: number }`) so the `pill` window immediately updates its `3/5` indicator without polling SQLite.

---

## 4. Recommended Project Directory Structure

```text
hexis/
├── README.md
├── AGENTS.md
├── ROADMAP_AND_STATUS.md
├── STARTER_PROMPT.md
├── docs/
│   ├── PRD_HEXIS.md
│   ├── TECH_STACK_AND_ARCHITECTURE.md
│   ├── DATA_MODEL_HEXIS.md
│   └── UI_DESIGN_HEXIS.md
├── package.json
├── index.html                   # Drawer window entry
├── pill.html                    # Docked pill window entry
├── vite.config.ts               # Multi-page Vite config (index.html + pill.html)
├── src/
│   ├── main.tsx                 # Drawer bootstrap
│   ├── pill-main.tsx            # Pill bootstrap
│   ├── styles/
│   │   └── tokens.css           # 60-30-10 Charcoal/Sand/Blue variables & fonts
│   ├── types/
│   │   └── models.ts            # Shared TS interfaces (Entry, Habit, Settings)
│   ├── lib/
│   │   ├── db/
│   │   │   ├── client.ts        # SQLite connection & migration runner
│   │   │   ├── migrations.ts    # SQLite schema DDL
│   │   │   ├── entriesRepo.ts   # CRUD, nesting, migration/schedule transactions
│   │   │   └── habitsRepo.ts    # Habit CRUD, weekday bitmask filtering, streaks
│   │   ├── parser.ts            # Smart quick-input prefix parser (- , o , * , ! )
│   │   └── dates.ts             # Local YYYY-MM-DD & weekday bit helpers
│   ├── store/
│   │   └── useHexisStore.ts     # Zustand UI & data state
│   └── components/
│       ├── PillApp.tsx          # Minimal edge tab UI
│       ├── DrawerShell.tsx      # Outer animated 340px card + draggable header/footer
│       ├── DateNav.tsx          # MON · DEC 14 + prev/next/today
│       ├── HabitsDrawer.tsx     # Nested slide-over daily habits check-in & manager
│       ├── EntryTree.tsx        # Recursive multi-level nested bullet list
│       ├── EntryRow.tsx         # Signifier toggle, inline edit, nest/migrate actions
│       ├── QuickInputBar.tsx    # Bottom auto-focused smart input
│       ├── SettingsDrawer.tsx   # Slide-over settings (edge, monitor, autostart, hotkeys, font, themes)
│       └── UndoToast.tsx        # 5-second delete undo bar
└── src-tauri/
    ├── Cargo.toml
    ├── tauri.conf.json          # Window definitions, plugins, tray config
    └── src/
        ├── main.rs
        ├── lib.rs               # Plugin registration, shortcut, tray, blur events
        ├── win32.rs             # WS_EX_TOOLWINDOW & multi-monitor rcWork positioning
        └── commands.rs          # Tauri IPC commands
```

---

## 5. Performance & Resource Guardrails

- **Bundle Diet:** Keep Vite chunks small; no moment.js (use native `Intl.DateTimeFormat` + tiny pure date helpers), no heavy animation libraries (use CSS transitions).
- **Database Indexes:** Index `(collection, log_date, parent_id, sort_order)` on `entries` and `(habit_id, log_date)` on `habit_logs` so date navigation feels instantaneous (<5ms).
- **Tray Icon:** Always provide a system tray icon with `Open Hexis (Alt+Q)`, `Reset Position`, and `Quit` so the user can recover if a monitor is disconnected.
