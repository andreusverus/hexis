# Tasks

## 1. Remove Collections (`Inbox` / `Future Log` / `schedule`)
- [x] Update `src/types/models.ts` (`CollectionType = "daily"`, remove `"scheduled"` from UI-facing `EntryStatus` if unused, or keep clean daily-only helpers).
- [x] Strip `schedule()` and non-daily collection queries/branches from `src/lib/db/entriesRepo.ts` and `src/stores/useHexisStore.ts`.
- [x] Update `src/lib/db/__tests__/entriesRepo.test.ts` and `src/stores/__tests__/useHexisStore.test.ts` to match daily-only scope.

## 2. Settings Model, Themes & Font Size Tokens (TDD)
- [x] Create `src/lib/settings.ts` with `HexisSettings`, `DEFAULT_SETTINGS`, `TRICOLOR_THEMES` (4 curated 3-color presets), `FONT_SIZES` (`s` / `m` / `l`), shortcut formatting/validation/conflict helpers, and `tauri-plugin-store` load/save wrappers.
- [x] Write unit tests in `src/lib/__tests__/settings.test.ts` covering defaults, theme/font-size lookup, shortcut accelerator formatting, and conflict detection (RED–GREEN–REFACTOR).
- [x] Add `[data-theme="..."]` and `[data-font-size="..."]` CSS variable definitions in `src/styles/tokens.css`, and wire `--font-entry-size` / `--font-meta-size` into `EntryRow.tsx`, `QuickInputBar.tsx`, and `InlineChildInput.tsx`.

## 3. Rust Backend: Settings Hydration, Dynamic Hotkey & Autostart
- [x] Update `src-tauri/src/commands.rs` and `src-tauri/src/lib.rs` to load initial `placement` and `globalShortcut` from `settings.json` on startup.
- [x] Add `set_global_shortcut(app, state, shortcut)` command with rollback on registration failure, and `set_launch_on_boot(app, enabled)` command using `tauri-plugin-autostart`.
- [x] Add Rust unit tests for shortcut/placement state handling in `src-tauri/src/commands.rs`.

## 4. `SettingsDrawer.tsx` & App Integration
- [x] Build `src/components/SettingsDrawer.tsx` (slide-over panel with Edge Left/Right toggle, Monitor selector, Launch on startup toggle, Global & Habits hotkey recorder + Reset, S/M/L font size selector, and 4 tricolor theme swatches).
- [x] Add Settings gear icon button in `DrawerShell.tsx` / `App.tsx`, wire custom `habitsShortcut` in `App.tsx`, show active `globalShortcut` in footer, and sync `settings:updated` theme changes to `PillApp.tsx`.

## 5. Sync Docs & Verify
- [x] Update `ROADMAP_AND_STATUS.md` and `docs/*` (`PRD_HEXIS.md`, `TECH_STACK_AND_ARCHITECTURE.md`, `DATA_MODEL_HEXIS.md`, `UI_DESIGN_HEXIS.md`) to remove Collections and reflect Phase 5 Settings.
- [x] Run `pnpm test`, `pnpm tsc --noEmit`, `pnpm build`, and `cargo check && cargo test` in `src-tauri/`.
