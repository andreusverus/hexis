import { LazyStore } from "@tauri-apps/plugin-store";

export type EdgeSide = "left" | "right";
export type FontSizeId = "s" | "m" | "l";
export type ThemeId = "sand-blue" | "cream-amber" | "fog-mint" | "ink-crimson";

export interface HexisSettings {
  edge: EdgeSide;
  monitorIndex: number;
  offsetYPercent: number;
  launchOnBoot: boolean;
  globalShortcut: string;
  habitsShortcut: string;
  settingsShortcut: string;
  fontSize: FontSizeId;
  theme: ThemeId;
}

export interface TricolorTheme {
  id: ThemeId;
  label: string;
  swatches: readonly [bg: string, text: string, accent: string];
}

export const TRICOLOR_THEMES: readonly TricolorTheme[] = [
  { id: "sand-blue", label: "Charcoal · Sand · Blue", swatches: ["#141517", "#E8E2D5", "#2E7CF6"] },
  { id: "cream-amber", label: "Obsidian · Cream · Amber", swatches: ["#121210", "#F2E9D8", "#E59A2E"] },
  { id: "fog-mint", label: "Slate · Fog · Mint", swatches: ["#121619", "#DCE3E8", "#2FB67C"] },
  { id: "ink-crimson", label: "Paper · Ink · Crimson", swatches: ["#F4F1EA", "#1F1E1C", "#D13B3B"] },
] as const;

export const FONT_SIZES: readonly { id: FontSizeId; label: string; entryPx: number }[] = [
  { id: "s", label: "S", entryPx: 13 },
  { id: "m", label: "M", entryPx: 15 },
  { id: "l", label: "L", entryPx: 17 },
] as const;

export const DEFAULT_SETTINGS: HexisSettings = {
  edge: "right",
  monitorIndex: 0,
  offsetYPercent: 50,
  launchOnBoot: false,
  globalShortcut: "Alt+Q",
  habitsShortcut: "Alt+H",
  settingsShortcut: "Alt+S",
  fontSize: "m",
  theme: "sand-blue",
};

const VALID_THEMES = new Set<string>(TRICOLOR_THEMES.map((t) => t.id));
const VALID_FONTS = new Set<string>(FONT_SIZES.map((f) => f.id));
const MODIFIER_KEYS = new Set(["Alt", "Control", "Shift", "Meta", "OS"]);

export interface ShortcutKeyInput {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

export function normalizeSettings(raw: Partial<HexisSettings> | null | undefined): HexisSettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SETTINGS };
  return {
    edge: raw.edge === "left" || raw.edge === "right" ? raw.edge : DEFAULT_SETTINGS.edge,
    monitorIndex:
      typeof raw.monitorIndex === "number" && Number.isInteger(raw.monitorIndex) && raw.monitorIndex >= 0
        ? raw.monitorIndex
        : DEFAULT_SETTINGS.monitorIndex,
    offsetYPercent:
      typeof raw.offsetYPercent === "number" && Number.isFinite(raw.offsetYPercent)
        ? Math.min(100, Math.max(0, raw.offsetYPercent))
        : DEFAULT_SETTINGS.offsetYPercent,
    launchOnBoot: typeof raw.launchOnBoot === "boolean" ? raw.launchOnBoot : DEFAULT_SETTINGS.launchOnBoot,
    globalShortcut:
      typeof raw.globalShortcut === "string" && raw.globalShortcut.trim().length > 0
        ? raw.globalShortcut.trim()
        : DEFAULT_SETTINGS.globalShortcut,
    habitsShortcut:
      typeof raw.habitsShortcut === "string" && raw.habitsShortcut.trim().length > 0
        ? raw.habitsShortcut.trim()
        : DEFAULT_SETTINGS.habitsShortcut,
    settingsShortcut:
      typeof raw.settingsShortcut === "string" && raw.settingsShortcut.trim().length > 0
        ? raw.settingsShortcut.trim()
        : DEFAULT_SETTINGS.settingsShortcut,
    fontSize:
      typeof raw.fontSize === "string" && VALID_FONTS.has(raw.fontSize)
        ? (raw.fontSize as FontSizeId)
        : DEFAULT_SETTINGS.fontSize,
    theme:
      typeof raw.theme === "string" && VALID_THEMES.has(raw.theme)
        ? (raw.theme as ThemeId)
        : DEFAULT_SETTINGS.theme,
  };
}

function normalizeKeyToken(key: string): string | null {
  if (!key || MODIFIER_KEYS.has(key)) return null;
  if (key === " ") return "Space";
  if (key.length === 1) return key.toUpperCase();
  return key;
}

/** Format a keyboard event into a Tauri accelerator string (requires >= 1 modifier + key). */
export function formatShortcutFromEvent(e: ShortcutKeyInput): string | null {
  if (!e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey) return null;
  const key = normalizeKeyToken(e.key);
  if (!key) return null;
  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Super");
  parts.push(key);
  return parts.join("+");
}

export function matchesShortcutEvent(shortcut: string, e: ShortcutKeyInput): boolean {
  const formatted = formatShortcutFromEvent(e);
  return formatted !== null && formatted.toLowerCase() === shortcut.trim().toLowerCase();
}

export function validateShortcutPair(next: string, other: string | readonly string[]): string | null {
  const trimmed = next.trim();
  if (!trimmed || !trimmed.includes("+")) {
    return "Include at least one modifier (Ctrl, Alt, Shift) and a key.";
  }
  const others = Array.isArray(other) ? other : [other];
  if (others.some((o) => trimmed.toLowerCase() === o.trim().toLowerCase())) {
    return `Shortcut "${trimmed}" is already used by another action.`;
  }
  return null;
}

export function applyAppearance(settings: Pick<HexisSettings, "theme" | "fontSize">): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.dataset.fontSize = settings.fontSize;
}

const store = new LazyStore("settings.json");

export async function loadSettings(): Promise<HexisSettings> {
  try {
    const raw = await store.get<Partial<HexisSettings>>("settings");
    const normalized = normalizeSettings(raw);
    applyAppearance(normalized);
    return normalized;
  } catch {
    applyAppearance(DEFAULT_SETTINGS);
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: HexisSettings): Promise<void> {
  const normalized = normalizeSettings(settings);
  applyAppearance(normalized);
  try {
    await store.set("settings", normalized);
    await store.save();
  } catch {
    // Non-Tauri environment (e.g., unit tests or browser preview)
  }
}
