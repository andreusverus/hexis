# Hexis

**Hexis** is a lightweight, keyboard-first Windows desktop utility that combines **Ryder Carroll's Bullet Journal rapid logging** with **daily habit tracking** inside a hybrid collapsible floating edge drawer.

Built with **Tauri v2 (Rust + WebView2)**, **React + TypeScript**, **Tailwind CSS**, and **SQLite** for near-instant launch, minimal idle RAM (~30–55 MB), and local-first reliability.

---

## Core Concept

- **Docked State:** A minimal, low-opacity vertical pill anchored to the screen edge (right by default) showing daily task progress (e.g., `3/5`).
- **Expanded State:** Summoned via click or global shortcut (`Alt + J`). Slides out a compact `340px` floating card with immediate focus on the quick-capture input.
- **Bullet Journal First:** Full Ryder Carroll signifier set (`•`, `○`, `—`, `×`, `>`, `<`, `*`, `!`), unlimited nesting, manual migration, Brain Dump/Inbox, and Future Log.
- **Anti-Slop UI:** Strict 60–30–10 palette (Deep Charcoal `#141517`, Warm Sand `#E8E2D5`, Electric Blue `#2E7CF6`), zero visual fluff, native utility feel.

---

## Documentation Index

| File | Purpose |
| :--- | :--- |
| [`AGENTS.md`](./AGENTS.md) | Persistent rules, architecture constraints, and anti-slop UI mandate for AI coding agents (T3 Code, OpenCode, Antigravity). |
| [`ROADMAP_AND_STATUS.md`](./ROADMAP_AND_STATUS.md) | Phased MVP build plan with progress checkboxes to keep multi-session builds aligned. |
| [`STARTER_PROMPT.md`](./STARTER_PROMPT.md) | Copy-paste bootstrap prompt (Phase 0) and phase-execution prompts for your AI agent. |
| [`docs/PRD_HEXIS.md`](./docs/PRD_HEXIS.md) | Complete Product Requirements Document (MVP scope, signifiers, habits, collections, v2 boundaries). |
| [`docs/TECH_STACK_AND_ARCHITECTURE.md`](./docs/TECH_STACK_AND_ARCHITECTURE.md) | Tauri v2 two-window Windows architecture, Win32 integration (`WS_EX_TOOLWINDOW`), and project structure. |
| [`docs/DATA_MODEL_HEXIS.md`](./docs/DATA_MODEL_HEXIS.md) | SQLite schema DDL, weekday bitmask habit frequencies, multi-level nesting, migration queries, and TypeScript types. |
| [`docs/UI_DESIGN_HEXIS.md`](./docs/UI_DESIGN_HEXIS.md) | Charcoal + Sand + Electric Blue design tokens, component dimensions, keyboard UX, and anti-bloat guidelines. |

---

## Windows Development Prerequisites

Before running Phase 0 setup, ensure your Windows machine has:

1. **Node.js (v20+ LTS)** and **pnpm** (`npm install -g pnpm`)
2. **Rust toolchain** via [rustup.rs](https://rustup.rs/) (MSVC target `x86_64-pc-windows-msvc`)
3. **Visual Studio C++ Build Tools** (Desktop development with C++ workload)
4. **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 10/11)

---

## Quick Start (With T3 Code / OpenCode / Antigravity)

1. Open this `hexis/` folder in **T3 Code** (or your preferred IDE/agent workspace).
2. Confirm your agent reads `AGENTS.md` automatically.
3. Open `STARTER_PROMPT.md`, copy the **Phase 0 Bootstrap Prompt**, and run it to scaffold the Tauri v2 + React + TypeScript + Tailwind project.
4. Work sequentially through Phases 1–6 in `ROADMAP_AND_STATUS.md`.
