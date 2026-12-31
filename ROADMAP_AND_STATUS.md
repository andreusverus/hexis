# Hexis — MVP Roadmap & Status Tracker

Update checkboxes (`[x]`) as each task is completed and verified. Do not skip ahead to the next phase until the current phase compiles cleanly.

---

## Phase 0: Project Bootstrap & Tooling
- [x] Initialize Tauri v2 + React + TypeScript + Vite project in `hexis/` using `pnpm`.
- [x] Configure Tailwind CSS v4, `lucide-react`, `zustand`, and fonts (`Inter` + `JetBrains Mono`).
- [x] Add Tauri v2 plugins: `tauri-plugin-sql` (sqlite), `tauri-plugin-global-shortcut`, `tauri-plugin-store`, `tauri-plugin-autostart`.
- [x] Configure multi-page Vite build (`index.html` for `drawer`, `pill.html` for `pill`).
- [x] Define `src/styles/tokens.css` with Charcoal (`#141517`), Sand (`#E8E2D5`), and Electric Blue (`#2E7CF6`) variables.
- [x] Verify `pnpm tsc --noEmit`, `pnpm build`, and `cargo check` pass cleanly.

## Phase 0.5: SDD, TDD & Lean Skills Setup
- [x] Initialize OpenSpec (`openspec/`) with Hexis spec context in `openspec/config.yaml`.
- [x] Install standalone Superpowers TDD skill (`test-driven-development`) to `.opencode/skills/` and `.agents/skills/`.
- [x] Install Caveman and Ponytail skills project-locally (`.agents/skills/` for Antigravity & OpenCode).
- [x] Configure Vitest (`vitest.config.ts`, `pnpm test`, `pnpm test:watch`) and passing smoke test (`src/lib/__tests__/smoke.test.ts`).
- [x] Verify `cargo test` runs cleanly in `src-tauri/`.
- [x] Update `AGENTS.md`, `ROADMAP_AND_STATUS.md`, and `STARTER_PROMPT.md` with SDD + TDD + Lean-Code workflow.

## Phase 1: Windows Two-Window Edge Drawer & OS Integration
- [x] Configure `pill` and `drawer` windows in `src-tauri/tauri.conf.json` (frameless, transparent, `alwaysOnTop`, `skipTaskbar`).
- [x] Implement `src-tauri/src/win32.rs` (`WS_EX_TOOLWINDOW` + multi-monitor `rcWork` positioning).
- [x] Implement Rust IPC commands (`open_drawer`, `close_drawer`, `toggle_drawer`, `set_pinned`, `update_placement`, `get_monitors`).
- [x] Register global shortcut `Alt + Q` and system tray icon (`Open`, `Reset Position`, `Quit`).
- [x] Wire unpinned auto-collapse on drawer blur (`WindowEvent::Focused(false)`).
- [x] Build `PillApp.tsx` and `DrawerShell.tsx` with `150ms–180ms` slide transitions and Pin toggle.

## Phase 2: SQLite Database Layer & Repositories
- [x] Implement `src/lib/db/migrations.ts` and `client.ts` with `entries`, `habits`, and `habit_logs` DDL (`WAL` mode + `foreign_keys = ON`).
- [x] Implement `src/lib/db/entriesRepo.ts`: CRUD, tree builder, fractional `sort_order` reordering, multi-level nesting (`indent`/`outdent`), and atomic `migrate (>)` / `schedule (<)` transactions.
- [x] Implement `src/lib/db/habitsRepo.ts`: CRUD, weekday bitmask filtering (`1..127`), completion toggle, and custom-frequency streak calculation.
- [x] Build `src/lib/parser.ts` for smart quick-input prefix parsing (`- `, `o `, `* `, `! `).
- [x] Wire `useHexisStore.ts` (Zustand) with `stats:updated` cross-window sync to `pill`.

## Phase 3: Bullet Journal Rapid Log & Multi-Level Nesting
- [x] Build `DateNav.tsx` (`MON · DEC 14`, prev/next arrows, click-to-Today).
- [x] Build `QuickInputBar.tsx` with live signifier preview and auto-focus on drawer open.
- [x] Build recursive `EntryTree.tsx` and `EntryRow.tsx` supporting all symbols (`□`, `☑`, calendar Event, `—`, `>`, `<`, `*`, `!`).
- [x] Implement inline editing (`Enter` save, `Esc` cancel), multi-level collapse/expand, `Tab`/`Shift+Tab` nesting, and drag-and-drop reordering.
- [x] Implement manual Migrate (`>`) to Today/chosen date and Schedule (`<`) to Future Log.
- [x] Implement Delete + 5-second `UndoToast.tsx` (`Ctrl + Z` support).

## Phase 4: Daily Habits Nested Drawer & Manager
- [x] Build nested slide-over `HabitsDrawer.tsx` triggered from bordered footer `x/y habits` pill button or `Alt + H`, keeping the main Daily Log clutter-free.
- [x] Wire Check-in mode (`○`/`●` circle, calm muted strikethrough done state, streak `· n`, keyboard `↑`/`↓` + `Space`/`Enter`).
- [x] Build Manage mode inside `HabitsDrawer.tsx`: single-field Daily add form + collapsible custom weekday picker, compact schedule badge (`Daily`, `Weekdays`, `Weekends`, `3/wk`–`6/wk` + hover tooltip), in-place inline edit (rename, `↑`/`↓` reorder, collapsible days, `Delete` with 5s `UndoToast` / `Ctrl+Z`), and multi-select bulk `Days` + bulk `Delete`.

## Phase 5: Settings, Hotkeys & Tricolor Themes
- [x] Remove `Inbox` / `Future Log` collections and `schedule` (`<`) code paths (`Daily` log only).
- [x] Build `src/lib/settings.ts` (`tauri-plugin-store` `settings.json` persistence, 4 curated 3-color tricolor theme presets, and customizable hotkey validation/conflict guard).
- [x] Wire Rust startup hydration, dynamic `set_global_shortcut` re-registration, and `set_launch_on_boot` (`tauri-plugin-autostart`).
- [x] Build slide-over `SettingsDrawer.tsx` triggered from a header gear icon (edge side Left/Right, monitor selector, launch-on-boot toggle, Global & Habits hotkey recorders, 3-color theme swatches) and sync live tokens/shortcuts across `App.tsx` and `PillApp.tsx`.

## Phase 6: Polish, Keyboard QA & Windows Packaging
- [x] Audit against `docs/UI_DESIGN_HEXIS.md` anti-slop rules (colors, spacing, zero clutter).
- [x] Verify full keyboard flow: `Alt + Q` → type → `Enter` → `Tab` nest → `Esc` collapse.
- [x] Test multi-monitor & taskbar work-area positioning on Windows 10/11.
- [x] Build release bundle (`pnpm tauri build`) and verify idle RAM footprint and cold-start speed.

## Phase 7: Daily Workflow Polish (v1.1)
- [x] Fix cold-boot Win32 drawer OS border via `SWP_FRAMECHANGED` and pre-show tool-window/DWM styling.
- [x] Fix stuck inline nested-child creation on drawer close/open by resetting transient inline states.
- [x] Add `doing` task status (SQLite migration `v3`, `W` shortcut + row micro-action, Electric Blue active accent).
- [x] Implement virtual rollover for unresolved `task`/`priority` entries onto Today (stamping `log_date = today` on completion; future-only `Move (>)`).
- [x] Replace WebView2 HTML5 drag with pointer-event mouse drag-and-drop (reorder before/after and drag-to-nest/reparent with cycle protection).
