# Starter Prompts for T3 Code / OpenCode / Antigravity

Copy and paste the prompts below into your AI coding agent when starting **Hexis**.

---

## Prompt 1 — Phase 0 Bootstrap (Run First)

```text
You are building Hexis, a lightweight Windows desktop Bullet Journal & Habit floating edge drawer app.

Before writing any code, read these project files in order:
1. AGENTS.md
2. ROADMAP_AND_STATUS.md
3. docs/PRD_HEXIS.md
4. docs/TECH_STACK_AND_ARCHITECTURE.md
5. docs/DATA_MODEL_HEXIS.md
6. docs/UI_DESIGN_HEXIS.md

Execute **Phase 0: Project Bootstrap & Tooling** from ROADMAP_AND_STATUS.md only:
- Scaffold the Tauri v2 + React + TypeScript + Vite project in this workspace using pnpm.
- Configure Tailwind CSS v4, lucide-react, zustand, and the Charcoal (#141517) + Sand (#E8E2D5) + Electric Blue (#2E7CF6) design tokens in src/styles/tokens.css.
- Add the required Tauri v2 plugins (sql with sqlite, global-shortcut, store, autostart).
- Set up the multi-page Vite entry points (index.html for drawer, pill.html for pill) and TypeScript interfaces in src/types/models.ts.
- Follow the strict anti-slop UI rules in AGENTS.md and UI_DESIGN_HEXIS.md.
- Run pnpm tsc --noEmit, pnpm build, and cargo check (in src-tauri/) to verify everything compiles cleanly.
- Update Phase 0 checkboxes in ROADMAP_AND_STATUS.md when complete, then summarize what was created and stop before Phase 1.
```

---

## Prompt 2 — Phase Execution Template (Phases 1 through 6)

Replace `[PHASE_NUMBER]` with `1`, `2`, `3`, `4`, `5`, or `6`:

```text
Read AGENTS.md and ROADMAP_AND_STATUS.md to check current progress.

Implement **Phase [PHASE_NUMBER]** from ROADMAP_AND_STATUS.md strictly following:
- docs/PRD_HEXIS.md (MVP scope only — no v2 features)
- docs/TECH_STACK_AND_ARCHITECTURE.md
- docs/DATA_MODEL_HEXIS.md
- docs/UI_DESIGN_HEXIS.md (strict Charcoal/Sand/Electric Blue minimalist anti-slop design)

Follow the SDD + TDD + Lean-Code workflow loop:
1. `/openspec-propose` — Propose the spec, design, and tasks for Phase [PHASE_NUMBER] before coding.
2. `/openspec-apply-change` — Implement tasks using strict RED-GREEN-REFACTOR (`test-driven-development` skill) for pure logic in `src/lib/` and Rust helpers, plus `/ponytail` lean-code discipline.
3. `/ponytail-review` — Audit diff for unnecessary complexity or speculative abstractions before verification.
4. `/openspec-verify-change` — Verify implementation against specs and run:
   - `pnpm test`
   - `pnpm tsc --noEmit`
   - `pnpm build`
   - `cargo test` (in `src-tauri/`)
5. Fix any test, type, or compiler errors, mark completed tasks in ROADMAP_AND_STATUS.md as `[x]`, and run `/openspec-archive-change`.
6. Report a concise summary of changes and any manual Windows checks needed.
```

---

## Prompt 3 — UI Anti-Slop Audit (Use Anytime UI Feels Bloated)

```text
Audit all React components and CSS against docs/UI_DESIGN_HEXIS.md and AGENTS.md Section 2C (Strict Anti-Slop UI/UX Mandate).
Remove any unnecessary gradients, shadows, modals, decorative copy, or non-palette colors. Ensure every surface uses #141517 / #1C1E22 / #26292E, text uses #E8E2D5 / #8E8A82, and #2E7CF6 is strictly reserved for active states, completed habits, focus rings, pin active, and primary actions. Keep everything compact and keyboard-first.
```
