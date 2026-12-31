# Product Requirements Document — Hexis

**Product Name:** Hexis  
**Platform:** Windows 10 / 11 Desktop Utility (Tauri v2)  
**Version:** 1.0 (MVP)  
**Core Goal:** A lightweight, distraction-free floating edge drawer combining Ryder Carroll's Bullet Journal rapid logging with compact daily habit tracking.

---

## 1. Product Vision & UX Mandate

Hexis lives quietly on the edge of the desktop so you can capture tasks, events, notes, and habits in under 2 seconds without breaking flow or switching to a heavy browser tab or full-screen note app.

**Non-Negotiable UX Rule (Default Frontend Mandate):**
Every screen, popover, and interaction must use the **most basic, functional, lightweight UI/UX possible**. Prioritize speed, keyboard navigation, and clarity over decoration. Zero visual clutter.

---

## 2. Hybrid Collapsible Edge Drawer Behavior

### 2.1 Docked State (Edge Pill)
- A thin, low-opacity vertical pill pinned to the screen edge (default: **right edge** of primary monitor).
- Displays minimal daily task progress (e.g., `3/5`) and a subtle grip/dot indicator.
- Always-on-top, hidden from Windows Taskbar and `Alt + Tab`.
- **Interaction:** Click only (no hover-to-open) to prevent accidental triggers while working near screen edges.

### 2.2 Expanded State (Floating Drawer)
- Triggered by **clicking the edge pill** or pressing the **global hotkey (`Alt + Q`)** from any Windows application.
- Slides out smoothly (`150ms–200ms` cubic-bezier) as a compact `340px`-wide floating card detached slightly (`12px`) from the screen edge.
- **Instant Capture:** Summoning the drawer automatically focuses the bottom Quick-Input Bar so the user can type and press `Enter` without touching the mouse.
- **Pin / Unpin Toggle:**
  - **Unpinned (default):** Clicking outside the drawer (window blur) or pressing `Esc` collapses it back to the edge pill.
  - **Pinned:** Stays open above active windows until manually collapsed or unpinned.
- **Placement Settings:** Configurable edge side (`Right` default / `Left`), vertical offset, and monitor selection.

---

## 3. MVP Feature Requirements

### 3.1 Bullet Journal Rapid Logging (Full Ryder Carroll Signifiers)

Hexis supports the complete classic Bullet Journal symbol vocabulary:

| Symbol | Name | Category | Meaning / Behavior |
| :---: | :--- | :--- | :--- |
| `□` | **Task** | Entry Type | Actionable item (default entry type). |
| `▶` | **Doing** | Task State | Active in-progress task (Electric Blue accent; toggled with `W` or row action; multiple allowed). |
| `☑` | **Task Done** | Task State | Completed task (muted styling + subtle strikethrough). |
| `>` | **Migrated** | Task State | Manually scheduled forward to a future date (`Tomorrow` or later). |
| `📅` (Calendar icon) | **Event** | Entry Type | Date/time-related experience, meeting, or milestone. |
| `—` | **Note** | Entry Type | Fact, idea, thought, or observation. |
| `*` | **Priority** | Signifier | Modifier prefix marking high importance (can combine with any type). |
| `!` | **Inspiration** | Signifier | Modifier prefix marking a great idea, mantra, or insight. |

#### Entry Operations (MVP)
- **Smart Quick-Input Bar (Bottom):**
  - Default input creates a **Task (`□`)**.
  - Typing `- `, `o `, `* `, or `! ` consumes the prefix into the left symbol indicator (`—`, calendar icon, `*`, `!`), keeping only clean entry text in the input (`Backspace` on empty input reverts the active type/signifier).
  - Entry text is capped at `280` characters; pressing `Enter` commits immediately and keeps focus ready for rapid logging.
- **Multi-Level Nesting:**
  - Arbitrary nesting depth (not limited to 1 level). Any entry type can be nested under another (e.g., `—` Notes or sub-tasks under a `□` Task or Event).
  - `Tab` indents under the previous sibling; `Shift + Tab` outdents (preserving row focus).
  - Collapsible parent toggle when an item has children (`ArrowLeft`/`ArrowRight`, `C`, or chevron click); long entry copy (`>70` chars) collapses to 2 lines with an inline `more`/`less` toggle.
- **Automatic Task Rollover & Future Scheduling (`>`):**
  - Unresolved `task` and `priority` items (`open` or `doing`) from earlier dates automatically appear on **Today** via virtual rollover (single SQLite row, no duplication) together with their nested subtrees; non-task items (`—`, Event, `!`) remain on their original date.
  - Completing a rolled-over task on Today stamps its `log_date = today` so it stays in Today's history.
  - Clicking **Move (`>`)** schedules an unresolved task forward to Tomorrow or a chosen future date (marking the source `migrated` with Undo support).
- **Inline Editing, Keyboard Navigation, Reordering & Delete/Undo:**
  - `ArrowUp` / `ArrowDown` navigates between entries and the Quick-Input Bar; `Space` toggles task completion; `W` toggles `doing` state; `Shift + ←` / `Shift + →` cycles entry type (`□` ↔ `*` ↔ `!` ↔ Event ↔ `—`); `*` / `!` toggles Priority / Inspiration; `Enter` or click text edits inline (`Enter` saves, `Esc` cancels, preserving row focus). Closing the drawer discards unfinished inline edits and nested child drafts.
  - Pointer-event mouse drag-and-drop (sibling reorder before/after or drop middle to nest/reparent) and `Alt + Up/Down` keyboard sibling reordering.
  - `Delete` / `Backspace` or trash button removes the entry with a brief, non-intrusive bottom **Undo** toast (`5s` window, `Ctrl + Z`).

### 3.2 Daily Log & Settings (MVP)
1. **Daily Log** (primary view) — Date header (`MON · DEC 14`) with prev/next day arrows and quick "Today" jump.
2. **Settings Drawer** — Slide-over panel opened via header gear icon for window edge (`Left`/`Right`), monitor selector, drawer size (`Compact`/`Large`), launch-on-boot toggle, customizable global & habits hotkeys, and curated 3-color tricolor themes.

### 3.3 Daily Habits (MVP)
- **Nested Habits Slide-Over Drawer:** Kept separate from the main todo list so the Daily Log stays uncluttered all day. Opened via the footer `x/y habits` trigger or `Alt + H` (`Esc` closes back to the log) for calm end-of-day check-ins.
- **Custom Frequency (Default: Daily):**
  - Each habit defaults to **Daily** (all 7 days).
  - Supports custom weekday schedules (e.g., Mon/Wed/Fri or Weekdays only).
  - Only habits scheduled for the viewed date appear in the Check-in list.
- **Interaction:** Spacious vertical rows (`○` / `●` circle + name + right-aligned streak). Single click or keyboard `↑`/`↓` + `Space`/`Enter` toggles completion (calm muted strikethrough + filled Electric Blue `●` circle).
- **Feedback:** Subtle streak indicator (`· n`) when streak > 0 and footer daily completion counter (compact, no bulky charts).
- **Manage Mode:** Secondary `Manage` toggle inside the Habits drawer to add habits (Daily default + collapsible custom days), inline-edit rows (rename, reorder, collapsible weekday schedule, Delete with 5s Undo toast / `Ctrl+Z`), or multi-select habits to bulk-delete or bulk-set custom days.

### 3.4 Minimalist Footer
- Displays compact daily completion metric (e.g., `3/5 tasks · 2/4 habits`, where `2/4 habits` opens the nested Habits drawer) and hotkey hint (`Alt+Q`).
- Quick access icon for minimal **Settings** (edge side, monitor, vertical offset, autostart toggle).

---

## 4. Explicitly Out of Scope for MVP (Deferred to v2)

Do **not** implement these in v1:
- Global full-text search (`Ctrl + F`) across past days and collections.
- Markdown / JSON export and backup tools.
- Time-based desktop notifications or calendar reminders for Events.
- Cloud sync, user accounts, or mobile companion apps.
- Countable/numeric habits (e.g., `4/8` cups) — v1 habits are binary toggles only.
- Analytics dashboards, heatmaps, or gamification badges.

---

## 5. Success Criteria (MVP Done Definition)

1. App boots quietly to Windows tray + docked edge pill under 60 MB RAM.
2. Pressing `Alt + Q` from any Windows app opens Hexis in `<200ms` with the cursor live in the quick-input bar.
3. User can log Tasks, Events, Notes, Priority/Inspiration signifiers, nest multiple levels deep, edit inline, drag-reorder, delete/undo, and manually migrate (`>`) or schedule (`<`) items.
4. User can manage daily and custom-frequency habits and toggle them per date with accurate streak calculation.
5. All data persists reliably across restarts in local SQLite.
