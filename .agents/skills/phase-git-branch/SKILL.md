---
name: phase-git-branch
description: Ensure a git repository exists and create a dedicated branch before implementing any Hexis phase or OpenSpec change. Run automatically before `/openspec-apply-change` or any phase implementation.
---

# Phase Git Branch Workflow

Run this before editing code for any phase or OpenSpec change.

## Steps

1. **Check git repository**
   Run `git rev-parse --is-inside-work-tree`.
   - If not a git repository:
     1. Run `git init -b main`.
     2. Verify `.gitignore` ignores `node_modules/`, `dist/`, `src-tauri/target/`, `.env*`, and `*.log`.
     3. Stage and commit the clean baseline on `main` (`git add -A && git commit -m "chore: initial baseline"`).

2. **Create or verify phase branch**
   Run `git branch --show-current`.
   - Target branch name: `<change-name>` (e.g., `phase-2-sqlite`) or `phase/<phase-slug>`.
   - If already on that branch, continue.
   - If on `main` (or `master`):
     - Check `git status --porcelain`. If uncommitted planning files (e.g., `openspec/changes/<change-name>/`) exist, either commit them on `main` first or carry them into the new branch.
     - Run `git checkout -b <branch-name>`.

3. **After phase completion**
   - Run all verification checks (`pnpm test`, `pnpm tsc --noEmit`, `pnpm build`, `cargo check`, `cargo test`) and `/ponytail-review`.
   - Commit changes on the phase branch (use `/caveman-commit` style), then merge to `main` when approved or archived.
