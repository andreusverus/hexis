# Hexis

**Hexis** is a lightweight, local-first, keyboard-first Windows desktop utility that brings **Bullet Journal rapid logging** and **daily habit tracking** into a collapsible floating edge drawer.

Built with **Tauri v2 (Rust + WebView2)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **SQLite** — designed to stay out of your way until you press `Alt + Q`, then disappear as soon as you're done.

---

## Why Hexis?

Most note and task apps are heavy browser tabs you forget to open. Hexis lives as a minimal vertical **edge pill** docked to your monitor (`36×84px`, hidden from `Alt + Tab` and the Windows taskbar) showing today's `done/total` progress. Press `Alt + Q` from any app, type a thought, hit `Enter`, and press `Esc` — back to work in seconds.

---

## Features

- **Two-Window Edge Shell (Windows 10/11):**
  - Low-opacity docked pill (`36×84px`) that expands into a crisp `Compact` (`340px`) or `Large` (`656px`) floating card.
  - Excludes itself from `Alt + Tab` and the taskbar (`WS_EX_TOOLWINDOW`), respects monitor work areas (`rcWork`), and supports multi-monitor left/right edge docking (drag header to snap).
  - Unpinned auto-collapse on blur, or pin always-on-top when referencing tasks.
- **Bullet Journal Rapid Log:**
  - Instant capture with smart prefix conversion: default `□` Task, `* ` Priority, `! ` Inspiration, `- ` Note, `o ` Event.
  - Unlimited multi-level nesting (`Tab` / `Shift + Tab`, `Shift + Enter` inline child) with collapsible subtrees.
  - Inline editing, keyboard & drag-and-drop sibling reordering, manual task migration (`>`) to tomorrow or a chosen date, and 5-second Undo (`Ctrl + Z`).
- **Daily Habits Slide-Over Drawer (`Alt + H`):**
  - Keeps the main Daily Log uncluttered while tracking daily or custom-weekday habits with streaks.
  - Inline Manage mode for adding, renaming, reordering, scheduling custom weekdays, and bulk actions with Undo.
- **Settings & Curated Tricolor Themes (`Alt + S`):**
  - 4 minimalist 3-color themes: **Charcoal · Sand · Blue**, **Obsidian · Cream · Amber**, **Slate · Fog · Mint**, and **Paper · Ink · Pink**.
  - Customizable shortcuts (Global toggle, Habits drawer, Settings drawer), monitor/edge selector, Compact/Large sizing, and Launch on Windows startup.
- **Local-First & Lightweight:**
  - All journal entries and habits live in local SQLite (`hexis.db`) and preferences in `settings.json`. Zero accounts, zero cloud sync, zero telemetry.
  - Small installer (~2.7 MB NSIS / ~3.4 MB MSI) and lean native Rust host (~27 MB working set).

---

## Installation (Windows 10 / 11)

### Option 1: Download Installer (Recommended)

1. Go to the **[Releases](https://github.com/andreusverus/hexis/releases)** page and download the latest Windows installer:
   - **`Hexis_0.1.0_x64-setup.exe`** — Per-user NSIS installer *(recommended, no admin rights required)*
   - **`Hexis_0.1.0_x64_en-US.msi`** — Standard Windows Installer package
2. Run the installer.
   > **Note on Windows SmartScreen:** Because MVP builds are unsigned, Windows may show *"Windows protected your PC"*. Click **More info → Run anyway** (or build from source below).
3. Launch **Hexis** from the Start Menu. The pill docks to your right screen edge — click it or press **`Alt + Q`** to open.

*Requires Microsoft Edge WebView2 Runtime (pre-installed on Windows 11 and modern Windows 10).*

### Option 2: Build from Source

#### Prerequisites
1. **Node.js v20+ LTS** and **pnpm** (`npm install -g pnpm`)
2. **Rust toolchain** via [rustup.rs](https://rustup.rs/) (`x86_64-pc-windows-msvc`)
3. **Visual Studio C++ Build Tools** (*Desktop development with C++* workload)

#### Build & Package
```powershell
git clone https://github.com/andreusverus/hexis.git
cd hexis
pnpm install
pnpm tauri build
```

Installers are generated in:
- `src-tauri/target/release/bundle/nsis/Hexis_0.1.0_x64-setup.exe`
- `src-tauri/target/release/bundle/msi/Hexis_0.1.0_x64_en-US.msi`

---

## Keyboard Shortcuts

| Shortcut | Context | Action |
| :--- | :--- | :--- |
| `Alt + Q` | Global (Windows) | Toggle Hexis drawer open/closed (auto-focuses Quick-Input) |
| `Alt + H` | Drawer open | Toggle nested Daily Habits drawer |
| `Alt + S` | Drawer open | Toggle Settings drawer |
| `Esc` | Drawer open | Cancel edit/popover → close nested drawer → collapse drawer |
| `/` | Drawer open | Jump focus to Quick-Input bar |
| `Enter` | Quick-Input / Row | Add entry / start inline edit |
| `Shift + Enter` | Focused row | Add nested child entry inline |
| `↑` / `↓` | Drawer open | Move focus between entries, header, Quick-Input, and footer |
| `Space` | Focused task | Toggle task/priority done (`□` ↔ `☑`) |
| `Tab` / `Shift + Tab` | Focused row | Indent (nest) / Outdent entry |
| `Alt + ↑` / `Alt + ↓` | Focused row | Reorder entry up/down among siblings |
| `Shift + ←` / `Shift + →` | Focused open row | Cycle entry type (`□`, `*`, `!`, Event, `—`) |
| `*` / `!` | Focused row | Toggle Priority (`*`) or Inspiration (`!`) |
| `←` / `→` / `C` | Focused parent row | Collapse / expand nested children |
| `Delete` / `Backspace` | Focused row | Delete entry (5s Undo toast) |
| `Ctrl + Z` | After delete | Undo last deletion |

---

## Development

```powershell
# Run desktop app in dev mode (hot reload)
pnpm tauri dev

# Run frontend unit tests (Vitest)
pnpm test

# Type-check & build frontend
pnpm build

# Run Rust checks & tests
cd src-tauri
cargo check
cargo test
```

---

## Project Documentation

| Document | Description |
| :--- | :--- |
| [`docs/PRD_HEXIS.md`](./docs/PRD_HEXIS.md) | Product scope, Bullet Journal signifiers, and MVP vs. v2 boundaries |
| [`docs/TECH_STACK_AND_ARCHITECTURE.md`](./docs/TECH_STACK_AND_ARCHITECTURE.md) | Two-window Tauri v2 architecture and Win32 integration |
| [`docs/DATA_MODEL_HEXIS.md`](./docs/DATA_MODEL_HEXIS.md) | SQLite schema (`WAL` + FKs), weekday bitmasks, and transactions |
| [`docs/UI_DESIGN_HEXIS.md`](./docs/UI_DESIGN_HEXIS.md) | 60–30–10 color tokens, layout specs, and anti-slop rules |
| [`ROADMAP_AND_STATUS.md`](./ROADMAP_AND_STATUS.md) | Phased MVP roadmap (Phases 0–6 complete) |
