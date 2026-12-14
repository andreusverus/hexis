# Proposal

## Why

Hexis is a focused daily bullet-journal and habit drawer, and maintaining separate `Inbox` and `Future Log` collections adds unneeded navigation and code complexity. Phase 5 replaces Collections with a streamlined, persistent **Settings** experience—letting users customize window edge/monitor, launch-on-boot, global and in-drawer hotkeys, font size (`S` / `M` / `L`), and curated 3-color tricolor themes.

## What Changes

- **BREAKING**: Remove `Inbox` and `Future Log` collections, `CollectionTabs`, and `schedule` (`<`) code paths across `entriesRepo`, `useHexisStore`, UI, and specs; Hexis operates strictly on the `Daily` log.
- Add a slide-over `SettingsDrawer` opened from a gear icon in the `DrawerShell` header (matching `HabitsDrawer` ergonomics and `Esc` close behavior).
- Persist all user preferences in `settings.json` via `tauri-plugin-store` and hydrate them on startup (before first render/placement).
- Support customizable hotkeys for **Global drawer toggle** (default `Alt+Q`, dynamically re-registered via `tauri-plugin-global-shortcut`) and **Habits drawer toggle** (default `Alt+H`).
- Support **Font Size** presets (`Small`, `Medium`/default, `Large` — e.g. `13px`, `15px`, `17px` base) and **Tricolor Theme** presets (4 curated 60–30–10 3-color palettes: `Charcoal · Sand · Blue` default, `Obsidian · Cream · Amber`, `Slate · Fog · Mint`, `Paper · Ink · Crimson`).
- Support **Window & OS** settings: edge side (`Left` / `Right`), monitor selector, and **Launch on Windows startup** (`tauri-plugin-autostart`).
- Sync `ROADMAP_AND_STATUS.md` and `docs/*` (`PRD_HEXIS.md`, `TECH_STACK_AND_ARCHITECTURE.md`, `DATA_MODEL_HEXIS.md`, `UI_DESIGN_HEXIS.md`) with the refactored Phase 5 scope.

## Capabilities

### New Capabilities
- `user-settings`: Persistent preferences store (`settings.json`), `SettingsDrawer` UI, S/M/L font scaling, curated 3-color theme tokens, and customizable shortcut bindings.

### Modified Capabilities
- `journal-entries`: Remove `inbox` and `future` collections and `schedule` (`<`) operations; restrict active journal entries to `daily`.
- `rapid-log-ui`: Add header Settings gear button, apply live font-size and tricolor theme CSS tokens, reflect the active global hotkey in the footer hint, and remove `schedule` (`<`) / collection references.
- `os-integration`: Re-register the global drawer hotkey dynamically when changed in settings and persist/apply placement and `launchOnBoot` autostart state.

## Impact

- **Frontend**: `src/styles/tokens.css`, `src/stores/useHexisStore.ts`, `src/lib/db/entriesRepo.ts`, `src/types/models.ts`, `src/components/DrawerShell.tsx`, `src/components/SettingsDrawer.tsx` (new), `src/lib/settings.ts` (new), `src/App.tsx`.
- **Backend (Rust)**: `src-tauri/src/commands.rs`, `src-tauri/src/lib.rs` (dynamic global shortcut update command, autostart toggle command, startup placement hydration).
- **Docs & Specs**: `ROADMAP_AND_STATUS.md`, `docs/PRD_HEXIS.md`, `docs/TECH_STACK_AND_ARCHITECTURE.md`, `docs/DATA_MODEL_HEXIS.md`, `docs/UI_DESIGN_HEXIS.md`, `openspec/specs/*`.
