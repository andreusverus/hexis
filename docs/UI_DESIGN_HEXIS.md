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
| **60% Border** | `--border-subtle` | `#26292E` | 1px hairlines separating header, habit strip, log, and footer. |
| **30% Primary Text** | `--text-primary` | `#E8E2D5` | Primary entry copy, dates, active bullet symbols (Warm Sand). |
| **30% Muted Text** | `--text-muted` | `#8E8A82` | Completed tasks (`×`), migrated items (`>`), timestamps, hints (Muted Sand). |
| **10% Accent** | `--accent-blue` | `#2E7CF6` | **Strictly reserved** for active states, completed habits, focus rings, active Pin icon, and primary submit action. |
| **10% Accent Soft** | `--accent-blue-soft` | `rgba(46, 124, 246, 0.14)` | Subtle fill for completed habit pill or active tab background. |

---

## 3. Typography

- **UI & Entry Copy:** `Inter`, system-ui, sans-serif (`15px` entry text, `1.45` line-height, regular `400` weight).
- **Monospace Metadata & Symbols:** `JetBrains Mono`, monospace (`13px` date header `MON · DEC 14`, `12px`–`13px` progress counters `3/5`, `12px` shortcut hints `Alt+Q`, and crisp bullet signifiers `• * ! ○ — ×`).

---

## 4. Layout & Exact Dimensions

### 4.1 Docked Edge Pill (`pill` window)
- **Size:** `28px` wide × `84px` tall.
- **Shape:** Rounded on the inner edge only (`border-radius: 10px 0 0 10px` when docked right; mirrored when docked left).
- **Opacity:** `0.72` at rest, `1.0` on hover.
- **Content (vertical stack):**
  - Subtle 2×3 dot grip (`#8E8A82`).
  - Vertical/stacked task progress `3/5` (`JetBrains Mono`, `12px`, `#E8E2D5`).

### 4.2 Floating Edge Drawer (`drawer` window)
- **Card Width:** `340px` fixed.
- **Card Height:** Up to `680px` (clamped to `workAreaHeight - 24px`), floating `12px` detached from the screen edge.
- **Border & Radius:** `1px solid #26292E`, `border-radius: 12px`, subtle elevation shadow (`0 12px 32px rgba(0, 0, 0, 0.45)`).

#### Internal Vertical Stack (Top to Bottom)
1. **Header (`44px` height, bottom hairline border):**
   - Left: Collection switcher icons (`Daily` | `Inbox` | `Future`) — minimal 14px Lucide icons, active tab underlined/highlighted in `#2E7CF6`.
   - Center (Daily view): `< MON · DEC 14 >` in `JetBrains Mono 11px` uppercase (`#E8E2D5`). Clicking date jumps back to Today.
   - Right: **Pin toggle** (turns `#2E7CF6` when pinned) + **Close** icon.
2. **Compact Habit Strip (Daily view only, `40px–44px` height, bottom hairline border):**
   - Horizontal scrollable/wrapping row of compact pills (`height: 26px`, `padding: 0 8px`, `border-radius: 6px`).
   - Unchecked: `#1C1E22` bg, `1px solid #26292E`, `#8E8A82` text.
   - Checked: `rgba(46, 124, 246, 0.14)` bg, `1px solid #2E7CF6`, `#E8E2D5` text.
   - Trailing `+` mini-button (`26px × 26px`) to open the compact inline Habit Manager.
3. **Rapid Bullet Log (Flex-1 scrollable body, `padding: 8px 10px`):**
   - Clean vertical list of `EntryRow` items.
   - **Nesting indentation:** `16px` per depth level with a subtle `1px solid #26292E` vertical guide line.
   - **Row anatomy:**
     - Single clickable symbol (`•` Task, `*` Priority in `#FB923C`, `!` Inspiration in `#2E7CF6`, `○` Event, `—` Note, `×` Done) in fixed-width `18px` monospace slot.
     - Entry text (`280`-char max; click or `Enter` to edit inline with crisp `1px` `#2E7CF6` underline; entries `>70` chars clamp to 2 lines with an inline `more`/`less` toggle; migrated rows show muted text + subtle `moved` tag).
     - Hover-only micro-actions on the right (`13px` muted icons): Move to tomorrow (curved arrow, only on open `task`/`priority`), Delete. Hidden until row hover/focus (and hidden during inline edit) to keep the list spotless.
4. **Smart Quick-Input Bar (`44px` height, top hairline border, `#1C1E22` bg):**
   - Left indicator showing active type symbol (`•`, `*`, `!`, `○`, `—`) as a single leading prefix (`* `, `! `, `- `, `o `) is consumed from the input (`Backspace` on empty reverts to `•`).
   - Borderless text input (`15px`, `#E8E2D5`, `280`-char max with compact `len/280` counter at `200+` chars, placeholder `Add task... (*, !, -, o)` in `#8E8A82`).
   - Focused state shows a crisp `1px` top border highlight in `#2E7CF6`.
5. **Minimalist Footer (`28px` height, `#141517`):**
   - Left: `3/5 tasks · 2/4 habits` (`JetBrains Mono 10px`, `#8E8A82`).
   - Right: `Alt+Q` hint + tiny gear icon for inline Settings panel.

---

## 5. Keyboard Shortcuts (MVP)

| Key | Context | Action |
| :--- | :--- | :--- |
| `Alt + Q` | Global (Windows) | Toggle Hexis drawer open/closed; auto-focus Quick-Input on open. |
| `Esc` | Drawer open | Cancel inline edit → or close inline panel → or collapse drawer (if unpinned). |
| `/` | Drawer open (not typing) | Focus Quick-Input Bar. |
| `Enter` | Quick-Input | Add bullet entry immediately. |
| `↑` / `↓` | Quick-Input / Row | Move focus between entries and Quick-Input Bar. |
| `Space` | Focused row | Toggle task/priority completion (`•`/`*` ↔ `×`). |
| `Shift + ←` / `Shift + →` | Focused open row | Cycle entry type (`•` Task ↔ `*` Priority ↔ `!` Inspiration ↔ `○` Event ↔ `—` Note). |
| `*` / `!` | Focused row | Toggle between Priority (`*`) / Inspiration (`!`) and Task (`•`). |
| `Enter` | Focused row | Start inline editing. |
| `Shift + Enter` | Focused row | Open inline nested child input (auto-expands; `Enter` adds & selects child, `Esc` closes). |
| `←` / `→` / `C` | Focused parent row | Collapse / expand (or toggle) nested children. |
| `Tab` / `Shift+Tab` | Focused row | Indent (nest deeper) / Outdent entry. |
| `Alt + ↑` / `Alt + ↓` | Focused row | Reorder entry up/down among siblings. |
| `Delete` / `Backspace` | Focused row | Delete entry (with 5s Undo toast). |
| `Ctrl + Z` | After delete | Undo last deletion (within toast window). |
