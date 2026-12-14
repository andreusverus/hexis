# Design

## Context

See `proposal.md` for motivation and scope. Hexis currently hardcodes `Alt+Q` and `Alt+H`, uses static CSS tokens in `src/styles/tokens.css`, has no `settings.json` persistence wired yet (though `tauri-plugin-store` and `tauri-plugin-autostart` are already in `src-tauri/Cargo.toml`), and still carries `inbox`/`future`/`schedule` code paths in `entriesRepo.ts`, `useHexisStore.ts`, `models.ts`, and `docs/*`.

## Goals / Non-Goals

**Goals:**
- Strip `inbox`, `future`, and `schedule` (`<`) code paths cleanly while keeping the existing SQLite `entries` table schema intact (no destructive DB migration needed).
- Provide a single typed `HexisSettings` module (`src/lib/settings.ts`) backed by `tauri-plugin-store` (`settings.json`), hydrated at startup in Rust (placement, global shortcut, autostart) and in React/Zustand (theme, font size, habits shortcut, settings UI state).
- Implement `SettingsDrawer.tsx` as a slide-over panel matching `HabitsDrawer.tsx` (`Esc` closes without collapsing the outer drawer, `Alt+Q` / `Settings` toggle resets cleanly).
- Apply tricolor themes and `S`/`M`/`L` font sizes purely via CSS custom properties (`data-theme` and `data-font-size` on `document.documentElement`) so all components and the `pill` window update instantaneously.

**Non-Goals:**
- Arbitrary RGB color pickers or per-element typography overrides (strict 60–30–10 curated 3-color presets + S/M/L presets only).
- Multi-collection navigation (`CollectionTabs`, `Inbox`, `Future Log`) or v2 features (cloud sync, search, notifications).
- Destructive SQLite schema migration dropping `collection` or `status = 'scheduled'` check constraints (existing DBs stay 100% compatible).

## Decisions

### 1. Keep SQLite schema intact; restrict app layer to `daily`
- **Choice**: Remove `inbox`, `future`, and `schedule()` from `entriesRepo.ts`, `useHexisStore.ts`, `models.ts`, and tests without altering the `entries` SQLite DDL.
- **Rationale**: Existing user databases (`hexis.db`) work with zero migration risk, while the application surface becomes strictly `daily`-only.

### 2. Settings persistence shared between Rust and Frontend via `settings.json`
- **Choice**: Read/write `settings.json` using `tauri-plugin-store` in both Rust (`setup` reads initial `placement` and `globalShortcut` before showing windows) and Frontend (`SettingsDrawer` saves changes and invokes Rust commands for live OS updates like `set_global_shortcut`, `update_placement`, `set_launch_on_boot`).
- **Rationale**: Reading `placement` and `globalShortcut` in Rust `setup` avoids a visual jump on startup and ensures the custom hotkey is active before the drawer is ever opened.

### 3. Tricolor themes & font-size via CSS variables (`data-theme` / `data-font-size`)
- **Choice**: Define 4 `[data-theme="..."]` blocks in `src/styles/tokens.css` overriding `--bg-base`, `--bg-elevated`, `--border-subtle`, `--text-primary`, `--text-muted`, `--accent-blue`, and `--accent-blue-soft`, plus `[data-font-size="s"|"m"|"l"]` setting `--font-entry-size` (`13px` / `15px` / `17px`) and `--font-meta-size` (`11px` / `12px` / `13px`).
- **Rationale**: Zero runtime style recalculation in React components; Tailwind utility classes already map to these CSS variables.

### 4. Dynamic global shortcut validation & conflict guard
- **Choice**: Pure helper in `src/lib/settings.ts` formats keyboard events into Tauri accelerator strings (requiring at least one modifier `Alt`/`Ctrl`/`Shift`/`Super` + a non-modifier key) and checks `globalShortcut !== habitsShortcut` before calling Rust `set_global_shortcut(shortcut)`. Rust unregisters the previous shortcut and registers the new one, rolling back to the previous shortcut if OS registration fails.
- **Rationale**: Prevents broken/unusable single-key shortcuts, avoids conflicts between Global and Habits shortcuts, and recovers gracefully if another Windows app already owns a global hotkey.

## Risks / Trade-offs

- **OS global shortcut already claimed by another app** → `set_global_shortcut` returns an error, rolls back to the previous working shortcut, and `SettingsDrawer` displays an inline error message without losing the working binding.
- **Pill window theme sync** → Emit `"settings:updated"` (or read `settings.json` in `PillApp.tsx`) so the pill's background/accent/border also match the active tricolor theme.
