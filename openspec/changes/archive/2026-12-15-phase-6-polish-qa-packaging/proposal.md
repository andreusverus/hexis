# Proposal

## Why

Phases 0 through 5 of Hexis are complete on `main`, delivering the two-window Windows edge drawer, local SQLite persistence, Bullet Journal rapid log with multi-level nesting, nested Daily Habits drawer, and Settings/themes/hotkeys. Before shipping Hexis as an installable Windows desktop app, we need a final quality gate (Phase 6): verifying anti-slop UI compliance, end-to-end keyboard operability, Windows 10/11 multi-monitor & taskbar work-area positioning, and producing a verified Windows release installer with acceptable idle RAM and cold-start performance.

## What Changes

- **UI Anti-Slop Audit & Polish**: Audit all drawer, pill, habits, and settings surfaces against `docs/UI_DESIGN_HEXIS.md` (strict 60-30-10 tokens across all 4 tricolor themes, `1px` hairline borders, no gradients/glows/clutter, `150ms–180ms` motion) and fix any visual or spacing regressions.
- **Full Keyboard Flow QA**: Verify and harden the end-to-end keyboard workflow (`Alt + Q` open/focus → type with signifiers → `Enter` add → `↑`/`↓` navigate → `Tab`/`Shift+Tab` nest → `Alt + H` habits → `Esc` cancel/collapse) across `drawer`, `HabitsDrawer`, and `SettingsDrawer`, adding unit/integration coverage for any edge-case fixes.
- **Windows Multi-Monitor & Taskbar Positioning QA**: Verify `win32.rs` work-area (`rcWork`) clamping, DPI scaling, left/right edge docking, and disconnected-monitor fallback on Windows 10/11, fixing any placement or focus edge cases discovered.
- **Windows Release Packaging & Performance Verification**: Configure release build optimization in `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json` (Windows NSIS `.exe` and/or WiX `.msi` installer targets, icons, metadata), run `pnpm tauri build`, and verify installed app cold-start speed and idle RAM footprint against the lightweight utility target (~30–55 MB).

## Capabilities

### New Capabilities
- `windows-packaging`: Defines Windows desktop release bundling (NSIS/MSI installer artifacts, app metadata and icons, release compiler profile) and post-build runtime verification gates (cold-start responsiveness, idle RAM footprint, and clean install/launch).

### Modified Capabilities
<!-- None: UI anti-slop rules, keyboard flows, and multi-monitor work-area placement are already specified in `rapid-log-ui`, `edge-drawer-window`, and `os-integration`; Phase 6 audits and fixes conformance to those existing specs. -->

## Impact

- **Backend / Packaging**: `src-tauri/Cargo.toml` (release profile optimization), `src-tauri/tauri.conf.json` (Windows bundle targets and metadata), `src-tauri/src/win32.rs` / `src-tauri/src/lib.rs` (only if Windows QA uncovers positioning or focus bugs).
- **Frontend**: `src/components/*`, `src/styles/tokens.css`, `src/App.tsx` (only targeted fixes uncovered during UI audit or keyboard QA).
- **Docs & Status**: `ROADMAP_AND_STATUS.md` (Phase 6 checkboxes) and any `docs/*` drift discovered during audit.
