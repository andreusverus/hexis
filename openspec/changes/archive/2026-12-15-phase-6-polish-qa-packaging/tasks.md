# Tasks

## 1. UI Anti-Slop Audit & Polish

- [x] 1.1 Audit all components (`DrawerShell`, `PillApp`, `DateNav`, `EntryTree`, `EntryRow`, `QuickInputBar`, `InlineChildInput`, `HabitsDrawer`, `SettingsDrawer`, `Tooltip`, `UndoToast`) and `src/styles/tokens.css` against `docs/UI_DESIGN_HEXIS.md` (strict 60-30-10 tokens across all 4 themes, `1px` borders, no gradients/glows/clutter, `150ms–180ms` motion); fix any violations and verify `pnpm tsc --noEmit` and `pnpm build` pass.
- [x] 1.2 Sync any stale spec/doc wording found during the audit (such as leftover `schedule` / `<` references in `openspec/specs/rapid-log-ui/spec.md` or `docs/UI_DESIGN_HEXIS.md`) and verify docs match current behavior.

## 2. Full Keyboard Flow QA

- [x] 2.1 Audit and test the full keyboard workflow (`Alt + Q` open & auto-focus → signifier prefixes `* `, `! `, `- `, `o ` → `Enter` add → `↑`/`↓` navigate → `Space` toggle → `Tab`/`Shift+Tab` nest/outdent → `Shift+Enter` inline child → `Alt + H` habits check-in → `Esc` cancel inline edit/popover then collapse drawer); fix any focus-loss or shortcut edge cases with unit tests and verify `pnpm test` passes.

## 3. Windows Multi-Monitor & Taskbar Positioning QA

- [x] 3.1 Review `src-tauri/src/win32.rs` and `src-tauri/src/lib.rs` work-area (`rcWork`) clamping, DPI scaling, left/right edge docking, Compact/Large height clamping, and disconnected-monitor fallback; add or update Rust unit tests for any edge-case fixes and verify `cargo check` and `cargo test` pass inside `src-tauri/`.
- [x] 3.2 Run live Windows 10/11 verification (`pnpm tauri dev` or release binary) across monitor edges, taskbar work area, `Alt + Tab` / taskbar exclusion (`WS_EX_TOOLWINDOW`), pin/unpin blur behavior, and tray `Reset Position`; record pass results and fix any OS-level issues found.

## 4. Windows Release Packaging & Runtime Verification

- [x] 4.1 Add optimized `[profile.release]` (`panic = "abort"`, `codegen-units = 1`, `lto = true`, `opt-level = "s"`, `strip = true`) to `src-tauri/Cargo.toml` and verify `src-tauri/tauri.conf.json` bundle metadata/icons (`productName`, `version`, `identifier`, `icons/*`) and Windows installer targets are valid.
- [x] 4.2 Run full automated quality gates (`pnpm test`, `pnpm tsc --noEmit`, `pnpm build`, `cargo check`, `cargo test`) and build the Windows release bundle with `pnpm tauri build`, verifying installer artifact(s) are created under `src-tauri/target/release/bundle/`.
- [x] 4.3 Launch the built release executable / installed app on Windows, verify cold-start speed into the docked `pill` state, verify bundled fonts/icons/SQLite/settings persistence, measure idle working-set RAM (`hexis.exe` + WebView2 processes), and update `ROADMAP_AND_STATUS.md` Phase 6 checkboxes (`[x]`).

## Workflow follow-up

- Run `/ponytail-review` before archiving Phase 6.
- Archive the `phase-6-polish-qa-packaging` change via `/openspec-archive-change` once all tasks and review checks pass.
