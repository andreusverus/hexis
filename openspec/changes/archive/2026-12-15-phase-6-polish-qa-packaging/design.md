# Design

## Context

See [proposal.md](./proposal.md) for motivation. Hexis already implements all MVP features (Phases 0–5) with Tauri v2, React 19, Vite 6, Tailwind CSS v4, SQLite (`tauri-plugin-sql`), and Win32 positioning (`src-tauri/src/win32.rs`). `src-tauri/tauri.conf.json` already configures `bundle.active: true`, `bundle.targets: "all"`, and icons (`32x32.png`, `128x128.png`, `icon.ico`), while `src-tauri/Cargo.toml` currently uses Cargo's default release profile without `lto` or `strip`.

## Goals / Non-Goals

**Goals:**
- Verify strict conformance to `docs/UI_DESIGN_HEXIS.md` across all 4 tricolor themes (`default`, `cream-amber`, `fog-mint`, `ink-pink`) and both drawer sizes (`Compact`, `Large`), fixing any visual/spacing drift.
- Verify the complete keyboard workflow end-to-end (`Alt + Q` → quick-input → `Enter` → `↑`/`↓` → `Tab`/`Shift+Tab` → `Alt + H` → `Esc`) and fix any focus-trap or shortcut edge cases.
- Verify Windows 10/11 multi-monitor, DPI scaling, and taskbar work-area (`rcWork`) clamping in `src-tauri/src/win32.rs`.
- Produce a clean, installable Windows release bundle (`pnpm tauri build`) with optimized release binary settings and measured idle RAM / cold-start metrics.

**Non-Goals:**
- No v2 features (global search, Markdown export, time-based notifications, cloud sync, auto-updater server, or EV code-signing certificates).
- No UI redesign or new user-facing features beyond fixing defects found during QA.

## Decisions

### 1. Release Profile Optimization in `src-tauri/Cargo.toml`
- **Decision**: Add a standard Tauri v2 `[profile.release]` block (`panic = "abort"`, `codegen-units = 1`, `lto = true`, `opt-level = "s"`, `strip = true`).
- **Rationale**: Keeps the Rust host binary small and lean in memory with zero runtime behavior risk, aligning with Hexis's lightweight utility target.
- **Alternative considered**: Leaving Cargo's default release profile (`opt-level = 3`, no LTO, unstripped) — produces a noticeably larger executable with no benefit for an I/O-bound edge utility.

### 2. Windows Bundle Targets (`nsis` and `msi`)
- **Decision**: Keep `bundle.targets: "all"` (or explicit `["nsis", "msi"]` if WiX/NSIS tooling dictates) in `src-tauri/tauri.conf.json` so `pnpm tauri build` emits standard Windows installers (`nsis` setup `.exe` and `msi` package) without requiring paid code signing during MVP.
- **Rationale**: Tauri v2's `nsis` `.exe` installer works out of the box on Windows 10/11 for per-user installation without admin prompts, while `msi` provides enterprise/standard Windows Installer compatibility.
- **Alternative considered**: Shipping only a raw `.exe` without an installer — poor end-user experience (no Start Menu shortcut, no Add/Remove Programs uninstall entry, harder autostart verification).

### 3. QA-Driven Surgical Fixes Only (Ponytail Discipline)
- **Decision**: Run structured checklists for (a) UI anti-slop audit, (b) keyboard flow QA, and (c) Windows multi-monitor/taskbar QA first; apply targeted fixes only for confirmed defects, paired with unit tests for any pure logic or Rust math changes.
- **Rationale**: Prevents speculative refactoring right before release.

## Risks / Trade-offs

- **[Risk] Windows WebView2 multi-process RAM accounting** → WebView2 spawns shared browser/GPU/renderer helper processes; measure both `hexis.exe` private working set and total WebView2 child working set in Task Manager / PowerShell (`Get-Process`) and record honestly rather than cherry-picking numbers.
- **[Risk] Unsigned installer SmartScreen warning on Windows** → Expected for unsigned local/MVP builds without an Authenticode certificate; document clearly as an MVP trade-off (code signing is post-MVP distribution).
- **[Risk] WiX / NSIS toolchain download on first `pnpm tauri build`** → Tauri CLI downloads NSIS/WiX build tools on first run; ensure network access is available during build or target `nsis` if WiX is unavailable.
