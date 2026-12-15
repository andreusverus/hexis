# windows-packaging Specification

## Purpose

Defines Windows desktop release packaging, installer artifacts, compiler optimization, and runtime footprint verification gates for Hexis so the application ships cleanly as a lightweight installable Windows utility.

## Requirements

### Requirement: Windows desktop installer bundle
Hexis SHALL build installable Windows desktop release packages (NSIS `.exe` setup and/or WiX `.msi` installer) via `pnpm tauri build` with valid product name (`Hexis`), version, bundle identifier (`com.hexis.app`), and Windows icon assets (`32x32.png`, `128x128.png`, `icon.ico`).

#### Scenario: Release build produces Windows installer artifacts
- **WHEN** `pnpm tauri build` runs on Windows
- **THEN** the frontend TypeScript/Vite bundle and Rust release binary compile cleanly without errors
- **AND** installable Windows bundle artifact(s) are generated under `src-tauri/target/release/bundle/`

#### Scenario: Installed app launches without console or missing assets
- **WHEN** the built Windows release executable is installed and launched
- **THEN** the `pill` window docks on the configured monitor edge with bundled fonts (`Inter`, `JetBrains Mono`) and icons intact, and no developer console window appears

### Requirement: Release binary and runtime footprint
Hexis release builds SHALL enable size-and-performance release optimization and SHALL target lightweight desktop runtime behavior on Windows (idle RAM within or close to the `30–55 MB` budget and responsive cold-start into the docked `pill` state).

#### Scenario: Idle memory and cold-start verification
- **WHEN** the release binary starts from cold launch and settles in the docked `pill` state
- **THEN** the app reaches the ready `pill` state without noticeable stall
- **AND** measured working-set memory footprint is recorded and verified against the lightweight utility budget

### Requirement: Pre-release quality gate
Before producing the final Windows release bundle, Hexis SHALL pass automated frontend and Rust verification gates (`pnpm test`, `pnpm tsc --noEmit`, `pnpm build`, `cargo check`, `cargo test`) alongside manual anti-slop UI, keyboard-flow, and multi-monitor/taskbar QA checklists.

#### Scenario: Automated and manual QA gates pass before release
- **WHEN** Phase 6 QA completes on the release branch
- **THEN** all automated frontend and Rust test/build checks exit with status `0`
- **AND** anti-slop UI compliance, end-to-end keyboard navigation, and multi-monitor/taskbar work-area placement are verified on Windows 10/11
