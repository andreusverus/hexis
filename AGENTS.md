# AGENTS.md — Hexis Engineering & Design Rules

This file governs all AI coding agents (**T3 Code**, **OpenCode**, **Antigravity**, or any sub-agent) working in the **Hexis** repository. Read this file before writing code or modifying architecture.

---

## 1. Source of Truth

Always check these specifications before implementing a feature:
1. `docs/PRD_HEXIS.md` — Product scope, MVP vs. v2 boundaries, user flows.
2. `docs/TECH_STACK_AND_ARCHITECTURE.md` — Tauri v2 two-window architecture, Rust/Win32 behavior, folder layout.
3. `docs/DATA_MODEL_HEXIS.md` — SQLite DDL, bitmask frequencies, nesting, transactions, TS interfaces.
4. `docs/UI_DESIGN_HEXIS.md` — Exact color tokens, spacing, typography, and anti-slop rules.
5. `ROADMAP_AND_STATUS.md` — Current phase and task checklist.

If a requested feature is listed under **v2 (Out of Scope)** in `docs/PRD_HEXIS.md` (e.g., global search, Markdown export, time-based notifications, cloud sync), **do not build it** during MVP.

**Keep Source-of-Truth Docs & Specs in Sync:** Whenever a user-approved change alters behavior, defaults, shortcuts, UI, data model, or architecture defined in `docs/*`, `ROADMAP_AND_STATUS.md`, or `openspec/specs/*`, **always update those documents and specs in the same change** so they never drift from the implementation.

---

## 2. Core Engineering Principles

### A. Lightweight Windows Utility First
- Target **low idle RAM (~30–55 MB)** and snappy **`150ms–200ms`** animations.
- **Never animate transparent WebView2 window resizing** via Win32 `SetWindowPos`. Use the **two-window architecture**:
  1. `pill` window: Small, frameless, always-on-top edge tab (`WS_EX_TOOLWINDOW`).
  2. `drawer` window: Pre-warmed, fixed-width (`360px` container holding a `340px` card) transparent window whose inner card animates via CSS `transform` and `opacity`.
- Both windows must set `skipTaskbar: true` and Win32 `WS_EX_TOOLWINDOW` so Hexis never clutters `Alt + Tab` or the Windows taskbar.
- Opening the drawer (via `Alt + Q` or pill click) must immediately focus the window and move keyboard focus to the bottom **Quick-Input Bar**.

### B. Data Integrity & Local-First SQLite
- All journal entries, habits, habit logs, and collections live in local SQLite (`hexis.db`).
- User preferences (edge side `left`/`right`, vertical offset, monitor index, pin state, shortcut) live in `tauri-plugin-store` (`settings.json`).
- **Task Migration (`>`) is strictly manual.** Never auto-migrate unfinished tasks across days.
- Wrap multi-step operations (like migrating a task `>` or scheduling `<` to Future Log) in SQLite transactions so the original item is marked `migrated`/`scheduled` and the new item is created atomically with `origin_entry_id` preserved.
- Multi-level nesting uses `parent_id` (self-referencing FK with `ON DELETE CASCADE`) and fractional `sort_order` (`REAL`) for fast reordering without rewriting sibling rows.

### C. Strict Anti-Slop UI/UX Mandate
- **Do NOT generate "AI slop" UI.** No glowing gradients, no decorative cards, no hero banners, no fake analytics dashboards, no heavy drop shadows, no modal walls, no emoji spam, no unnecessary onboarding tours.
- **Strict 60–30–10 Color Palette:**
  - `60%` Background: `#141517` (primary surface), `#1C1E22` (elevated input/pills), `#26292E` (1px hairline borders).
  - `30%` Text & Structure: `#E8E2D5` (Warm Sand primary text & bullet symbols), `#8E8A82` (Muted Sand metadata & completed items).
  - `10%` Accent: `#2E7CF6` (Electric Blue — **only** for active states, completed habits, focus rings, active pin, primary action).
- Keep every screen compact, scannable, and keyboard-operable.

---

## 3. Coding Standards

- **Frontend:** TypeScript (strict mode), React functional components, Tailwind CSS utility classes mapped to semantic CSS tokens, `lucide-react` icons (14px–16px, 1.75px stroke).
- **Backend:** Rust (Tauri v2), clean error handling (`Result<T, String>` or `thiserror`), keep Win32 interop isolated in `src-tauri/src/win32.rs`.
- **State & Queries:** Keep SQL queries isolated in `src/lib/db/` repository modules. UI components must never embed raw SQL strings.
- **No Unsolicited Dependencies:** Do not add heavy UI component libraries (MUI, AntD, Chakra, etc.). Keep dependencies minimal.

---

## 4. Agent Workflow Rules

1. **Work one phase at a time** from `ROADMAP_AND_STATUS.md`.
2. **SDD (OpenSpec):** Every feature slice in Phases 1–6 starts with `/openspec-propose` before coding.
3. **Git Branch Per Phase (`phase-git-branch`):** Before implementing any phase or running `/openspec-apply-change`, follow `.agents/skills/phase-git-branch/SKILL.md` — ensure `git init` exists and create/switch to a dedicated branch (e.g., `phase-2-sqlite`) from `main`. Never implement a new phase directly on `main`.
4. **TDD (RED–GREEN–REFACTOR):** All pure logic in `src/lib/` (parser, dates, bitmask streaks, fractional `sort_order`, tree builder) and Rust helpers (`src-tauri/src/win32.rs` math, state logic) MUST follow strict RED–GREEN–REFACTOR (`test-driven-development` skill) with `pnpm test` and `cargo test`.
5. **Always-On Ponytail & Caveman (Project Default):** Both `ponytail` (`full` level) and `caveman` are **always active by default** in this repository unless the user explicitly says `stop ponytail`, `stop caveman`, or `normal mode`. Follow Ponytail's minimalism discipline (smallest complete change, no speculative abstractions, keep error handling/validation/tests) and run `/ponytail-review` before archiving a phase. Reply in terse Caveman voice in chat while keeping code, comments, docs, and commit messages in normal clean prose.
6. Before coding a phase, briefly list the files you will create or modify.
7. After completing tasks, verify before marking any task `[x]`:
   - Unit tests pass (`pnpm test`).
   - TypeScript compiles cleanly (`pnpm tsc --noEmit`).
   - Frontend builds (`pnpm build`).
   - Rust compiles and tests pass (`cargo check` and `cargo test` inside `src-tauri/`).
8. Update `ROADMAP_AND_STATUS.md` checkboxes (`[x]`) at the end of each completed task/phase.
9. Never claim a command or build succeeded without running it. If a Windows-specific build step cannot run in a non-Windows sandbox, explicitly note what must be verified locally on Windows.
