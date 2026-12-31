# UI/UX Design Specification — Hexis

**Design Philosophy:** Ultra-lightweight, functional, keyboard-first desktop utility. Zero visual bloat, zero "AI slop" ornamentation. Every pixel serves rapid capture, scanning, or completion.

---

## 1. Anti-Slop Rules (Strict Enforcement)

1. **No Gradients or Neon Glows:** Flat, crisp surfaces with 1px hairline borders only. No glassmorphism blur overload, no glowing box-shadows around buttons, no colorful aura backgrounds.
2. **No Decorative Chrome:** No hero banners, no motivational quotes, no onboarding carousels, no avatar placeholders, no charts/graphs in MVP.
3. **No Modal Walls:** Use inline editing, compact popovers, or inline expanders (e.g., for Habit creation or Settings) inside the `340px` drawer.
4. **Compact Density:** High information clarity without cramped touch targets. Every row should feel tactile and snappy like Linear, Raycast, or a crisp terminal-adjacent utility.
5. **Fast Motion Only:** `150ms–180ms` transitions (`cubic-bezier(0.16, 1, 0.3, 1)`). Never bounce, wobble, or delay user input.

---

## 2. Color System (60–30–10 Rule)

Define these exact tokens in `src/styles/tokens.css`:

| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **60% Dominant** | `--bg-base` | `#141517` | Main drawer surface & docked pill background (Deep Charcoal). |
| **60% Elevated** | `--bg-elevated` | `#1C1E22` | Quick-input bar, habit pills, hover rows, inline popovers. |
| **60% Border** | `--border-subtle` | `#26292E` | 1px hairlines separating header, log, nested drawers, and footer. |
| **30% Primary Text** | `--text-primary` | `#E8E2D5` | Primary entry copy, dates, active bullet symbols (Warm Sand). |
| **30% Muted Text** | `--text-muted` | `#8E8A82` | Completed tasks (`☑`), migrated items (`>`), timestamps, hints (Muted Sand). |
| **10% Accent** | `--accent-blue` | `#2E7CF6` | **Strictly reserved** for active states, completed habits, focus rings, active Pin icon, and primary submit action. |
| **10% Accent Soft** | `--accent-blue-soft` | `rgba(46, 124, 246, 0.14)` | Subtle fill for completed habit pill or active tab background. |

---

## 3. Typography

- **UI & Entry Copy:** `Inter`, system-ui, sans-serif (`15px` entry text, `1.45` line-height, regular `400` weight).
- **Monospace Metadata & Symbols:** `JetBrains Mono`, monospace (`13px` date header `MON · DEC 14`, `12px`–`13px` progress counters `3/5`, `12px` shortcut hints `Alt+Q`, crisp bullet signifiers `□ * ! — ☑`, habit circles `○ ●`, and monochrome Lucide `Calendar` icon for Events).

---

## 4. Layout & Exact Dimensions

### 4.1 Docked Edge Pill (`pill` window)
- **Size:** `36px` wide × `84px` tall (widened from `28px` so the `done/total` counter has breathing room).
- **Shape:** Rounded on the inner edge only (`border-radius: 10px 0 0 10px` when docked right; mirrored when docked left).
- **Opacity:** `0.72` at rest, `1.0` on hover.
- **Content (vertical stack):**
  - Subtle 2×3 dot grip (`#8E8A82`).
  - Vertical/stacked task progress `3/5` (`JetBrains Mono`, `12px`, `#E8E2D5`).

### 4.2 Floating Edge Drawer (`drawer` window)
- **Card Width:** `340px` (`Compact` default, `364px` window) or `656px` (`Large`, `680px` window), clamped to `workAreaWidth - 24px`.
- **Card Height:** `65%` of `workAreaHeight` clamped `[460px, 720px]` (`Compact`) or `80%` clamped `[520px, 920px]` (`Large`), clamped to `workAreaHeight - 24px`, floating `12px` detached from the screen edge.
- **Border & Radius:** `1px solid #26292E`, `border-radius: 12px`, subtle elevation shadow (`0 12px 32px rgba(0, 0, 0, 0.45)`).

#### Internal Vertical Stack (Top to Bottom)
1. **Header (`44px` height, bottom hairline border, draggable to snap Left/Right):**
   - Left: `HEXIS` wordmark (`JetBrains Mono 13px` uppercase).
   - Center: `< MON · DEC 14 >` in `JetBrains Mono 11px` uppercase (`#E8E2D5`). Clicking date jumps back to Today.
   - Right: **Settings gear** (`SettingsDrawer` slide-over), **Pin toggle** (turns `#2E7CF6` when pinned), and **Close** icon.
2. **Rapid Bullet Log (Flex-1 scrollable body, `padding: 8px 10px`):**
   - Clean vertical list of `EntryRow` items. Clicking empty canvas whitespace below the list (or in an empty log) spawns an inline input row directly in the canvas (`Enter` adds and stays ready for the next line; empty `Enter`, `Esc`, or blur closes it).
   - **Nesting indentation:** `16px` per depth level with a subtle `1px solid #26292E` vertical guide line.
   - **Row anatomy:**
     - Single clickable symbol (`□` Task, `▶` Doing in `#2E7CF6`, `*` Priority in `#FB923C` or `#2E7CF6` when doing, `!` Inspiration in `#2E7CF6`, Calendar icon Event, `—` Note, `☑` Done task) in fixed-width `18px` monospace slot. Active `doing` rows carry a subtle `#2E7CF6` `2px` left inset accent and soft blue surface tint.
     - Entry text (`280`-char max; click or `Enter` to edit inline with crisp `1px` `#2E7CF6` underline; entries `>70` chars clamp to 2 lines with an inline `more`/`less` toggle; migrated rows show muted text + subtle `moved` tag). Rows support pointer-event mouse drag-and-drop with a floating held-row ghost and parting-row shift (vertical 50/50 split reorders before/after with a `#2E7CF6` drop line; dragging right `>= 24px` switches to nesting inside with an indented `#2E7CF6` child bar).
     - Hover-only micro-actions on the right (`13px` muted icons): Start/stop working (`W`, on unresolved `task`/`priority`), Move to tomorrow (curved arrow, only on unresolved `task`/`priority`), Delete. Hidden until row hover/focus (and hidden during inline edit) to keep the list spotless.
3. **Smart Quick-Input Bar (`44px` height, top hairline border, `#1C1E22` bg):**
   - Left indicator showing active type symbol (`□`, `*`, `!`, calendar icon, `—`) as a single leading prefix (`* `, `! `, `- `, `o `) is consumed from the input (`Backspace` on empty reverts to `□`).
   - Borderless text input (`15px`, `#E8E2D5`, `280`-char max with compact `len/280` counter at `200+` chars, placeholder `Add task... (*, !, -, o)` in `#8E8A82`).
   - Focused state shows a crisp `1px` top border highlight in `#2E7CF6`.
4. **Nested Habits Slide-Over Drawer (Daily view, triggered from footer `x/y habits` or `Alt + H`):**
   - Full-height CSS slide-over panel (`160ms cubic-bezier(0.16, 1, 0.3, 1)`) covering the log body while keeping the main Daily Log clutter-free all day.
   - **Check-in mode (default):** Vertical rows (`min-height: 42px`, `border-radius: 8px`) with `○`/`●` circle, habit name, and right-aligned streak (`· n`). Checked rows stay calm (`1px solid #26292E`, muted strikethrough text, Electric Blue filled `●` circle only).
   - **Manage mode (`Manage` toggle):** Single-field add form (`New habit (Daily)…` + optional collapsible `Custom` weekday chips) + flat list of all active habits with multi-select checkboxes (bulk `Days` schedule apply + bulk `Delete` with 5s Undo toast) and in-place inline `Edit` (rename, reorder `↑`/`↓`, collapsible `Change` weekday chips, `Delete` with Undo).
5. **Minimalist Footer (`34px` height, `#141517`):**
   - Left: `3/5 tasks` (`JetBrains Mono 12px`, `#8E8A82`) + bordered elevated pill button `2/4 habits ›` (`height: 24px`, `#1C1E22` bg, `1px solid #26292E`, `#E8E2D5` text; Electric Blue highlight when open or all habits done) to open the nested Habits drawer.
   - Right: Active global shortcut hint (default `Alt+Q`).

---

## 5. Keyboard Shortcuts (MVP)

| Key | Context | Action |
| :--- | :--- | :--- |
| `Alt + Q` | Global (Windows) | Toggle Hexis drawer open/closed; auto-focus Quick-Input on open. |
| `Alt + H` | Drawer open (Daily) | Toggle nested Habits check-in drawer open/closed. |
| `Alt + S` | Drawer open | Toggle Settings slide-over drawer open/closed. |
| `Esc` | Drawer open | Cancel inline edit → or close inline panel → or collapse drawer (if unpinned). |
| `/` | Drawer open (not typing) | Focus Quick-Input Bar. |
| `Enter` | Quick-Input | Add bullet entry immediately. |
| `↑` / `↓` | Quick-Input / Row | Move focus between entries and Quick-Input Bar. |
| `Space` | Focused row | Toggle task/priority completion (`□`/`▶`/`*` ↔ `☑`). |
| `W` | Focused row | Toggle `doing` state (`open` ↔ `doing`) on `task`/`priority` rows. |
| `Shift + ←` / `Shift + →` | Focused open row | Cycle entry type (`□` Task ↔ `*` Priority ↔ `!` Inspiration ↔ Event ↔ `—` Note). |
| `*` / `!` | Focused row | Toggle between Priority (`*`) / Inspiration (`!`) and Task (`□`). |
| `Enter` | Focused row | Start inline editing. |
| `Shift + Enter` | Focused row | Open inline nested child input (auto-expands; `Enter` adds & selects child, `Esc` closes). |
| `←` / `→` / `C` | Focused parent row | Collapse / expand (or toggle) nested children. |
| `Tab` / `Shift+Tab` | Focused row | Indent (nest deeper) / Outdent entry. |
| `Alt + ↑` / `Alt + ↓` | Focused row | Reorder entry up/down among siblings. |
| `Delete` / `Backspace` | Focused row | Delete entry (with 5s Undo toast). |
| `Ctrl + Z` | After delete | Undo last deletion (within toast window). |
